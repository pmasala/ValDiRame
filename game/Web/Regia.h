#pragma once
namespace valley {
struct Direction {
 int chapter=0,beat=0;
 bool film=false,trust=false;
 float time=0,progress=0,lane=0,other=0,alarm=0;
 int role=0;
 bool seated()const{return chapter==6||chapter==8;}
 float rise(float start,float length)const{return smooth((time-start)/length);}
};
inline Direction scene;
}
