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
constexpr int W=170,H=320,bl=38;
#include "brightness.h"
uint8_t buf[W*H];
const char *screenMode="home";
void homeScreen(){
  displayShowHome();
  screenMode="home";
}
uint16_t *pendingFrames=nullptr,*playing=nullptr;
size_t received=0;
// The controller sends at most 24 RGB565 frames per design.
constexpr size_t capacity=24*2*sizeof(buf);
int countFrames=0,period=0,currentFrame=-1;
uint32_t epoch=0;
bool bouncing=false;
bool bounceFlip=false;
int bounceWidth=0,bounceHeight=0;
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
int scrollRate=0;
bool reversedStrip=false,overlayText=false;
void playStudio(){
  uint32_t elapsed=millis()-epoch;
  if(bouncing){
    auto position=[](uint64_t time,uint32_t duration,int range){
      uint32_t phase=time%duration;
      uint32_t distance=phase<duration/2?phase*2:(duration-phase)*2;
      return (int)((uint64_t)distance*range/duration);
    };
    int x=position((uint64_t)elapsed*2+period/4,period,W-bounceWidth);
    int y=H-bounceHeight-position(elapsed,period,H-bounceHeight);
    if(bounceFlip){
      x=W-bounceWidth-x;
      y=H-bounceHeight-y;
    }
    int phase=(uint64_t)elapsed*24/period%24;
    int colorIndex=phase<3?0:phase<9?1:phase<12?2:phase<15?3:phase<21?4:5;
    int index=(y*(W+1)+x)*6+colorIndex;
    if(index==currentFrame)return;
    currentFrame=index;
    const uint16_t colors[]={
      (13<<11)|(63<<5)|23,(31<<11)|(26<<5)|18,(31<<11)|(55<<5)|12,
      (17<<11)|(28<<5)|31,(8<<11)|(51<<5)|31,(31<<11)|(28<<5)|8
    };
    uint16_t color=colors[colorIndex];
    displayBeginFrame();
    uint16_t rowPixels[W];
    for(int row=0;row<H;row++){
      int spriteRow=row-y;
      for(int column=0;column<W;column++){
        uint16_t rgb=0;
        int spriteColumn=column-x;
        if(spriteRow>=0 && spriteRow<bounceHeight &&
           spriteColumn>=0 && spriteColumn<bounceWidth){
          uint16_t mask=playing[spriteRow*bounceWidth+spriteColumn]>>11;
          if(mask){
            int red=(color>>11)*mask/31;
            int green=((color>>5)&63)*mask/31;
            int blue=(color&31)*mask/31;
            rgb=(red<<11)|(green<<5)|blue;
          }
        }
        rowPixels[column]=rgb;
      }
      displayWriteRgb565Row(rowPixels);
      if(row%16==0)yield();
    }
    return;
  }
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
  bool incomingBounce=server.arg("bounce")=="1";
  if(server.arg("color")!="565" || !pendingFrames || !received ||
     (incomingBounce?received!=2*sizeof(buf):received%(2*sizeof(buf))) ||
     server.header("X-Pocket")!=key){
    free(pendingFrames);pendingFrames=nullptr;server.send(400);return;
  }
  int left=W,top=H,right=-1,bottom=-1;
  if(incomingBounce){
    for(int row=0;row<H;row++)for(int column=0;column<W;column++){
      if(pendingFrames[row*W+column]){
        if(column<left)left=column;
        if(column>right)right=column;
        if(row<top)top=row;
        if(row>bottom)bottom=row;
      }
    }
    if(right<left || bottom<top){
      free(pendingFrames);pendingFrames=nullptr;server.send(400);return;
    }
    bounceWidth=right-left+1;
    bounceHeight=bottom-top+1;
    for(int row=0;row<bounceHeight;row++)
      memmove(pendingFrames+row*bounceWidth,
              pendingFrames+(top+row)*W+left,
              bounceWidth*sizeof(uint16_t));
  }
  free(playing);playing=pendingFrames;pendingFrames=nullptr;
  bouncing=incomingBounce;
  bounceFlip=incomingBounce && server.arg("flip")=="1";
  countFrames=incomingBounce?1:received/(2*sizeof(buf));
  period=constrain(server.arg("ms").toInt(),80L,60000L);
  scrollRate=constrain(server.arg("scroll").toInt(),0L,125L);
  overlayText=countFrames==2 && server.arg("overlay")=="1";
  reversedStrip=server.arg("reverse")=="1";
  screenMode="studio";epoch=millis();currentFrame=-1;playStudio();server.send(200,"text/plain","ok");
}
void showFrame(){
  displayShowRgb332(buf);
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
  if(WiFi.softAP("Pocket Viewer",pocketPassword))startServer();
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