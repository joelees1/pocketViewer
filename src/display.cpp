#include "display.h"

#include "home.h"
#include "soc/gpio_struct.h"

namespace {
constexpr int dc = 7;
constexpr int cs = 6;
constexpr int rst = 5;
constexpr int dx = 35;
constexpr int dy = 0;
const int pins[] = {39, 40, 41, 42, 45, 46, 47, 48};

void putByte(uint8_t value) {
  GPIO.out1_w1tc.val = 0x1e780;
  GPIO.out1_w1ts.val = ((value & 15) << 7) | ((value & 240) << 9);
  GPIO.out_w1tc = 1 << 8;
  GPIO.out_w1ts = 1 << 8;
}

void command(uint8_t value) {
  digitalWrite(dc, LOW);
  putByte(value);
  digitalWrite(dc, HIGH);
}

void position(int value) {
  putByte(value >> 8);
  putByte(value);
}

void setWindow(int y, int height) {
  command(0x2a);
  position(dx);
  position(dx + DisplayWidth - 1);
  command(0x2b);
  position(dy + y);
  position(dy + y + height - 1);
  command(0x2c);
}
}

void displayBegin() {
  for (int pin : {dc, cs, rst, BacklightPin}) pinMode(pin, OUTPUT);
  for (int pin : pins) pinMode(pin, OUTPUT);
  for (int pin : {15, 8, 9}) {
    pinMode(pin, OUTPUT);
    digitalWrite(pin, HIGH);
  }

  digitalWrite(cs, LOW);
  digitalWrite(rst, LOW);
  delay(50);
  digitalWrite(rst, HIGH);
  delay(150);
  command(0x11);
  delay(120);
  command(0x3a);
  putByte(0x55);
  command(0x36);
  putByte(0);
  command(0x21);
  command(0x13);
  command(0x29);
  delay(50);
  digitalWrite(BacklightPin, LOW);
}

void displayBeginFrame() {
  setWindow(0, DisplayHeight);
}

void displayWriteRgb565Row(const uint16_t *pixels) {
  for (int x = 0; x < DisplayWidth; x++) {
    putByte(pixels[x] >> 8);
    putByte(pixels[x]);
  }
}

void displayShowHome() {
  displayBeginFrame();
  for (int i = 0; i < DisplayWidth * DisplayHeight; i++) {
    putByte(welcome[i] >> 8);
    putByte(welcome[i]);
    if (i % 2000 == 0) yield();
  }
}

void displayShowRgb332(const uint8_t *pixels) {
  displayBeginFrame();
  for (int i = 0; i < DisplayWidth * DisplayHeight; i++) {
    uint8_t value = pixels[i];
    int red = value >> 5;
    int green = (value >> 2) & 7;
    int blue = value & 3;
    uint16_t rgb = ((red * 31 / 7) << 11) | ((green * 9) << 5) | (blue * 31 / 3);
    putByte(rgb >> 8);
    putByte(rgb);
    if (i % 2000 == 0) yield();
  }
}
