#include "web_server.h"

#include <WiFi.h>
#include <string.h>

#include "page.h"

extern bool serving;
extern uint16_t *playing;

void homeScreen();
void frame();
void upload();
void updateBrightnessFromWeb(int value);

WebServer server(80);
String key;

void startServer() {
  serving = true;
  Serial.println(WiFi.softAPIP());
  key = String(esp_random(), HEX) + String(esp_random(), HEX);
  const char *headers[] = {"X-Pocket"};
  server.collectHeaders(headers, 1);
  server.on("/", HTTP_GET, [] {
    const char *marker = strstr(page, "@KEY@");
    if (!marker) {
      server.send(500);
      return;
    }
    server.setContentLength(strlen(page) - 5 + key.length());
    server.sendHeader("Cache-Control", "no-store");
    server.send(200, "text/html; charset=utf-8", "");
    server.sendContent_P(page, marker - page);
    server.sendContent(key);
    server.sendContent_P(marker + 5);
  });
  server.on("/home", HTTP_POST, [] {
    if (server.header("X-Pocket") != key) {
      server.send(403);
      return;
    }
    free(playing);
    playing = nullptr;
    homeScreen();
    server.send(200, "text/plain", "ok");
  });
  server.on("/light", HTTP_POST, [] {
    if (server.header("X-Pocket") != key) {
      server.send(403);
      return;
    }
    updateBrightnessFromWeb(server.arg("value").toInt());
    server.send(200, "text/plain", "ok");
  });
  server.on("/frame", HTTP_POST, frame, upload);
  server.begin();
}

void handleServer() {
  if (serving) server.handleClient();
}
