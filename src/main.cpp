// Step 1: Replace the empty string below with a private password (12-63 letters and numbers).
// Step 2: Select LilyGo T-Display-S3 and the USB port, then Upload.
constexpr char pocketPassword[] = "rorysucksatkrillion";
static_assert(sizeof(pocketPassword)>=13 && sizeof(pocketPassword)<=64, "Set your own 12-63 character password at the top of PocketStudio.ino.");
#include <Arduino.h>
#include <WiFi.h>
#include <ESPmDNS.h>
#ifndef ARDUINO_LILYGO_T_DISPLAY_S3
#error Select LilyGo T-Display-S3
#endif
#include "display.h"
#include "web_server.h"
#include "page.h"
#include <Preferences.h>

Preferences prefs;
bool serving=false;
constexpr int W=170,H=320,dc=7,cs=6,rst=5,bl=38,dx=35,dy=0;
#include "brightness.h"
uint8_t buf[170*320];
const char *screenMode="home";
void homeScreen(){
  displayShowHome();
  screenMode="home";
}
unsigned long last=0;

uint16_t *pendingFrames=nullptr,*playing=nullptr;
size_t received=0;
// The controller sends at most 24 RGB565 frames per design.
constexpr size_t capacity=24*2*sizeof(buf);
int countFrames=0,period=0,currentFrame=-1;
uint32_t epoch=0;
void upload(){
  auto &u=server.upload();
  if(u.status==UPLOAD_FILE_START){
    free(pendingFrames);pendingFrames=nullptr;received=0;
    if(server.header("X-Pocket")==key && u.name=="screen"){
      free(playing);playing=nullptr;
      pendingFrames=(uint16_t*)ps_malloc(capacity);
    }
  }else if(u.status==UPLOAD_FILE_WRITE && pendingFrames){
    if(received+u.currentSize>capacity){free(pendingFrames);pendingFrames=nullptr;return;}
    memcpy((uint8_t*)pendingFrames+received,u.buf,u.currentSize);received+=u.currentSize;
  }else if(u.status==UPLOAD_FILE_ABORTED){free(pendingFrames);pendingFrames=nullptr;}
}
void showFrame();
int scrollRate=0;
bool reversedStrip=false,overlayText=false;
void playStudio(){
  uint32_t elapsed=millis()-epoch;
  int width=overlayText?H:countFrames*H;
  int index=scrollRate?((uint64_t)elapsed*scrollRate/1000)%width:(elapsed/period)%countFrames;
  if(index==currentFrame)return;
  currentFrame=index;
  displayBeginFrame();
  uint16_t rowPixels[W];
  for(int row=0;row<H;row++){
    int src=(index+(reversedStrip?row:H-1-row))%width;
    int column=reversedStrip?src%H:H-1-src%H;
    const uint16_t *pixels=playing+(overlayText&&scrollRate?H*W:0)+(scrollRate?(src/H*H+column):(index*H+row))*W;
    for(int y=0;y<W;y++){
      uint16_t rgb=pixels[y];
      if(scrollRate && overlayText){
        int a=rgb>>11;
        rgb=playing[row*W+y];
        if(a==31)rgb=65535;
        else if(a){
          int r=rgb>>11,g=(rgb>>5)&63,b=rgb&31;
          rgb=((r+(31-r)*a/31)<<11)|((g+(63-g)*a/31)<<5)|(b+(31-b)*a/31);
        }
      }
      rowPixels[y]=rgb;
    }
    displayWriteRgb565Row(rowPixels);
    if(row%16==0)yield();
  }
}
void frame(){
  if(server.arg("color")!="565" || !pendingFrames || !received || received%(2*sizeof(buf)) || server.header("X-Pocket")!=key){
    free(pendingFrames);pendingFrames=nullptr;server.send(400);return;
  }
  free(playing);playing=pendingFrames;pendingFrames=nullptr;
  countFrames=received/(2*sizeof(buf));period=constrain(server.arg("ms").toInt(),80L,60000L);
  scrollRate=constrain(server.arg("scroll").toInt(),0L,125L);
  overlayText=countFrames==2 && server.arg("overlay")=="1";
  reversedStrip=server.arg("reverse")=="1";
  screenMode="studio";epoch=millis();currentFrame=-1;playStudio();server.send(200,"text/plain","ok");
}
void showFrame(){
  displayShowRgb332(buf);
  last=millis();
}

void updateBrightnessFromWeb(int value) {
  brightness.set(value);
  brightness.changed = millis();
}

void setup(){
  Serial.setRxBufferSize(8192);
  Serial.begin(115200);Serial.setTimeout(1200);
  displayBegin();
  homeScreen();
  prefs.begin("pocket-v1",false);
  brightness.begin();
  WiFi.persistent(false);WiFi.mode(WIFI_AP);
  if(WiFi.softAP("Pocket Studio",pocketPassword))startServer();
}
void usb(){
  if(!Serial.available())return;
  String op=Serial.readStringUntil('\n');
  if(op=="LIGHT" || op=="LIGHT+" || op=="LIGHT-"){
    if(op.length()==6)brightness.step(op[5]=='+'?1:-1,millis());
    Serial.printf("LIGHT %d saved=%d top=%d bottom=%d\n",brightness.level,brightness.saved,digitalRead(0),digitalRead(14));
  }else if(op=="STATUS"){
    Serial.printf("STUDIO-HQ mode=%s clients=%d frame=%d\n",screenMode,WiFi.softAPgetStationNum(),currentFrame);
  }else if(op=="PS?"){
    Serial.print("PS3 ");Serial.println(serving?WiFi.softAPIP().toString():"USB");
  }else if(op=="PSF"){
    free(playing);playing=nullptr;
    Serial.println("NEXT");
    for(size_t i=0;i<sizeof(buf);i+=3200){
      if(Serial.readBytes(buf+i,3200)!=3200){Serial.println("FAIL");return;}
      if(i+3200<sizeof(buf))Serial.println("NEXT");
    }
    showFrame();screenMode="usb";Serial.println("DRAWN");
  }
}
void loop(){
  brightness.poll();usb();
  handleServer();
  if(playing)playStudio();
  delay(1);
}