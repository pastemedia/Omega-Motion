// SPDX-License-Identifier: GPL-3.0-or-later
// Native finishing companion. Use an installed FFmpeg build with the desired drivers.
#include <algorithm>
#include <cstdio>
#include <string>
#include <vector>
#ifdef _WIN32
#include <process.h>
#else
#include <unistd.h>
#endif
int main(int argc,char** argv) {
 using namespace std;
 if(argc!=3 && argc!=4) {
   fprintf(stderr,"Use finish preview input or finish encoder input output.mp4\n");
   return 2;
 }
 string mode=argv[1];
 const vector<string> codecs={"libx264","h264_nvenc","h264_amf","h264_qsv","h264_mediacodec"};
 vector<string> command;
 if(mode=="preview" && argc==3) command={"ffplay","-autoexit","-i",argv[2]};
 else if(mode=="flow60" && argc==4 && argv[3][0]!='-'){
    command={"ffmpeg","-n","-v","error","-i",argv[2],"-vf","minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1","-c:v","libx264","-pix_fmt","yuv420p","-c:a","aac",argv[3]};
 }
 else if(argc==4 && find(codecs.begin(),codecs.end(),mode)!=codecs.end() && argv[3][0]!='-'){
    command={"ffmpeg","-n","-v","error","-i",argv[2],"-map","0:v:0","-map","0:a?","-c:v",mode,
      "-b:v","12M","-pix_fmt","yuv420p","-c:a","aac","-movflags","+faststart",argv[3]};
 } else return 2;
 vector<char*> args;
 for(auto &s:command) {
#ifdef _WIN32
   if(s.find('"')!=string::npos)return 2;
   if(s.find(' ')!=string::npos)s="\""+s+"\"";
#endif
   args.push_back(s.data());
 }
 args.push_back(nullptr);
#ifdef _WIN32
 return _spawnvp(_P_WAIT,args.front(),args.data());
#else
 execvp(args.front(),args.data());
 perror("Install FFmpeg and ffplay");return 1;
#endif
}
