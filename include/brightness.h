#pragma once
// T-Display S3, USB on left: GPIO0 is above GPIO14.
// Pulse protocol from LILYGO's T-Display-S3 factory sketch.
struct Brightness {
  uint8_t level=0,saved=0;
  uint32_t edge=0,changed=0;
  int candidate=0,stable=0;
  void set(int target){
    if(target<1)target=1;
    if(target>16)target=16;
    if(!level){
      digitalWrite(bl,LOW);delay(4);
      digitalWrite(bl,HIGH);delayMicroseconds(35);
      level=16;
    }
    int count=(level-target+16)%16;
    for(int i=0;i<count;i++){
      digitalWrite(bl,LOW);delayMicroseconds(2);
      digitalWrite(bl,HIGH);delayMicroseconds(2);
    }
    level=target;
  }
  void begin(){
    pinMode(0,INPUT_PULLUP);pinMode(14,INPUT_PULLUP);
    int initial=prefs.getUChar("backlight",12);
    set(initial>=1 && initial<=16?initial:12);
    saved=level;
  }
  void step(int delta,uint32_t now){
    set(level+delta);changed=now;
  }
  void poll(){
    uint32_t now=millis();
    int input=(digitalRead(0)==LOW)-(digitalRead(14)==LOW);
    if(input!=candidate){candidate=input;edge=now;}
    if(stable!=candidate && now-edge>=25){
      stable=candidate;
      if(stable)step(stable,now);
    }
    if(level!=saved && now-changed>=800){
      if(prefs.putUChar("backlight",level)==1)saved=level;
      changed=now;
    }
  }
} brightness;
