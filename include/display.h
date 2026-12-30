#pragma once

#include <Arduino.h>

constexpr int DisplayWidth = 170;
constexpr int DisplayHeight = 320;
constexpr int BacklightPin = 38;

void displayBegin();
void displayShowHome();
void displayShowRgb332(const uint8_t *pixels);
void displayBeginFrame();
void displayWriteRgb565Row(const uint16_t *pixels);
