// SPDX-License-Identifier: GPL-3.0-or-later
// Freestanding routines shared between the renderer and native test harness.
extern "C" {
double sample_time(int frame,int fps){return double(frame)/fps;}
double source_time(double start,double local,double rate,double ramp){
    return start+local*(rate+0.5*ramp*local);
}
double ease_curve(double x,double p,double q){
    double u=1-x;
    return 3*u*u*x*p+3*u*x*x*q+x*x*x;
}
}
#ifdef TEST_TIMELINE
#include <cassert>
int main(){
 assert(sample_time(60,30)==2.0);
 assert(source_time(1,2,1,0.5)==4.0);
 assert(ease_curve(.5,0,1)==.5);
}
#endif
