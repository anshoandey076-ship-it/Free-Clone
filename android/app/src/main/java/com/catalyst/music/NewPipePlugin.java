package com.catalyst.music;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.schabi.newpipe.extractor.MediaFormat;
import org.schabi.newpipe.extractor.NewPipe;
import org.schabi.newpipe.extractor.ServiceList;
import org.schabi.newpipe.extractor.downloader.Downloader;
import org.schabi.newpipe.extractor.downloader.Request;
import org.schabi.newpipe.extractor.downloader.Response;
import org.schabi.newpipe.extractor.exceptions.ReCaptchaException;
import org.schabi.newpipe.extractor.stream.AudioStream;
import org.schabi.newpipe.extractor.stream.StreamInfo;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.GZIPInputStream;

@CapacitorPlugin(name = "NewPipe")
public class NewPipePlugin extends Plugin {
    private static volatile boolean initialized = false;
    private static final Object INIT_LOCK = new Object();
    private final ExecutorService executor = Executors.newFixedThreadPool(2);

    private void ensureInit() {
        if (!initialized) {
            synchronized (INIT_LOCK) {
                if (!initialized) {
                    NewPipe.init(new SimpleDownloader());
                    initialized = true;
                }
            }
        }
    }

    @PluginMethod
    public void getAudioUrl(PluginCall call) {
        String videoId = call.getString("videoId");
        if (videoId == null || videoId.trim().isEmpty()) {
            call.reject("Missing videoId");
            return;
        }

        final String cleanId = videoId.trim();
        executor.execute(() -> {
            try {
                ensureInit();
                String watchUrl = "https://www.youtube.com/watch?v=" + cleanId;
                StreamInfo info = StreamInfo.getInfo(ServiceList.YouTube, watchUrl);
                List<AudioStream> audioStreams = info.getAudioStreams();

                if (audioStreams == null || audioStreams.isEmpty()) {
                    call.reject("No audio streams found");
                    return;
                }

                AudioStream best = null;
                AudioStream bestM4a = null;

                for (AudioStream stream : audioStreams) {
                    String content = stream.getContent();
                    if (content == null || !content.startsWith("http")) {
                        continue;
                    }
                    if (best == null || stream.getAverageBitrate() > best.getAverageBitrate()) {
                        best = stream;
                    }
                    MediaFormat format = stream.getFormat();
                    if (format == MediaFormat.M4A) {
                        if (bestM4a == null || stream.getAverageBitrate() > bestM4a.getAverageBitrate()) {
                            bestM4a = stream;
                        }
                    }
                }

                AudioStream chosen = bestM4a != null ? bestM4a : best;
                if (chosen == null) {
                    call.reject("No playable audio URL found");
                    return;
                }

                JSObject result = new JSObject();
                result.put("url", chosen.getContent());
                result.put("bitrate", chosen.getAverageBitrate());
                result.put("mimeType", chosen.getFormat() != null ? chosen.getFormat().getMimeType() : "audio/mp4");
                result.put("duration", info.getDuration());
                call.resolve(result);
            } catch (Exception e) {
                call.reject("Extraction failed: " + (e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName()));
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        executor.shutdownNow();
        super.handleOnDestroy();
    }

    private static class SimpleDownloader extends Downloader {
        private static final String DEFAULT_USER_AGENT =
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0";

        @Override
        public Response execute(Request request) throws IOException, ReCaptchaException {
            HttpURLConnection conn = (HttpURLConnection) new URL(request.url()).openConnection();
            conn.setRequestMethod(request.httpMethod());
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(15000);
            conn.setInstanceFollowRedirects(true);
            conn.setRequestProperty("User-Agent", DEFAULT_USER_AGENT);

            Map<String, List<String>> headers = request.headers();
            if (headers != null) {
                for (Map.Entry<String, List<String>> entry : headers.entrySet()) {
                    String key = entry.getKey();
                    List<String> values = entry.getValue();
                    if (key == null || values == null || values.isEmpty() || key.equalsIgnoreCase("Accept-Encoding")) {
                        continue;
                    }
                    String sep = key.equalsIgnoreCase("Cookie") ? "; " : ", ";
                    StringBuilder joined = new StringBuilder();
                    for (int i = 0; i < values.size(); i++) {
                        if (i > 0) joined.append(sep);
                        joined.append(values.get(i));
                    }
                    conn.setRequestProperty(key, joined.toString());
                }
            }

            byte[] dataToSend = request.dataToSend();
            if (dataToSend != null && dataToSend.length > 0) {
                conn.setDoOutput(true);
                try (OutputStream os = conn.getOutputStream()) {
                    os.write(dataToSend);
                    os.flush();
                }
            }

            int responseCode = conn.getResponseCode();
            String responseMessage = conn.getResponseMessage() != null ? conn.getResponseMessage() : "";
            String latestUrl = conn.getURL().toString();

            if (responseCode == 429) {
                conn.disconnect();
                throw new ReCaptchaException("reCaptcha Challenge requested", latestUrl);
            }

            InputStream rawStream = responseCode >= 400 ? conn.getErrorStream() : conn.getInputStream();
            String responseBody = "";
            if (rawStream != null) {
                String contentEncoding = conn.getContentEncoding();
                InputStream decodedStream = "gzip".equalsIgnoreCase(contentEncoding)
                        ? new GZIPInputStream(rawStream)
                        : rawStream;
                try (InputStream is = decodedStream; ByteArrayOutputStream buffer = new ByteArrayOutputStream()) {
                    byte[] chunk = new byte[8192];
                    int read;
                    while ((read = is.read(chunk)) != -1) {
                        buffer.write(chunk, 0, read);
                    }
                    responseBody = buffer.toString(StandardCharsets.UTF_8.name());
                }
            }

            Map<String, List<String>> responseHeaders = new HashMap<>();
            Map<String, List<String>> rawHeaders = conn.getHeaderFields();
            if (rawHeaders != null) {
                for (Map.Entry<String, List<String>> entry : rawHeaders.entrySet()) {
                    if (entry.getKey() != null && entry.getValue() != null) {
                        responseHeaders.put(entry.getKey(), entry.getValue());
                    }
                }
            }

            conn.disconnect();
            return new Response(responseCode, responseMessage, responseHeaders, responseBody, latestUrl);
        }
    }
}
