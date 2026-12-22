#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <time.h>
static float Q[456976]; static float M[26]; static char tr[12000000],te[20000]; static int nte; static char W[10000][12]; static int nW;
static unsigned long long s=88172645463325252ULL; static unsigned rnd(unsigned n){s^=s<<13;s^=s>>7;s^=s<<17;return (s>>11)%n;}
static double U(){return rnd(1000000)/1e6;}
static double score(const int*p,int n){double t=0;for(int i=0;i+3<n;i++)t+=Q[((p[i]*26+p[i+1])*26+p[i+2])*26+p[i+3]];return t;}
static double acc(const int*a,const int*b,int n){int k=0;for(int i=0;i<n;i++)k+=a[i]==b[i];return (double)k/n;}
static void shuf(int*a,int n){for(int i=n-1;i>0;i--){int j=rnd(i+1),t=a[i];a[i]=a[j];a[j]=t;}}
static double best; static int bp[2000];
static void keep(int*d,int n,double sc){if(sc>best){best=sc;memcpy(bp,d,n*sizeof(int));}}
static void caesar(int*c,int n){int d[2000];for(int k=0;k<26;k++){for(int i=0;i<n;i++)d[i]=(c[i]-k+26)%26;keep(d,n,score(d,n));}}
static void mono(int*c,int n){int d[2000];for(int r=0;r<25;r++){int k[26];for(int i=0;i<26;i++)k[i]=i;shuf(k,26);for(int i=0;i<n;i++)d[i]=k[c[i]];double cur=score(d,n);
 for(int it=0;it<12000;it++){double T=12.0*(1-it/12000.0)+0.05;int a=rnd(26),b=rnd(26);if(a==b)continue;int t=k[a];k[a]=k[b];k[b]=t;for(int i=0;i<n;i++)d[i]=k[c[i]];double x=score(d,n);if(x>=cur||U()<exp((x-cur)/T)){cur=x;keep(d,n,x);}else{t=k[a];k[a]=k[b];k[b]=t;}}}}
static void vigkey(int*c,int n,int*k,int L,int*d){for(int i=0;i<n;i++)d[i]=(c[i]-k[i%L]+26)%26;}
static void vig(int*c,int n,int maxL){int d[2000],k[40];double g=-1e18;int gb[2000];for(int L=1;L<=maxL&&L<=n/2;L++){best=-1e18;for(int r=0;r<12;r++){
 for(int j=0;j<L;j++){if(r==0){double bs=-1e18;for(int q=0;q<26;q++){double z=0;for(int i=j;i<n;i+=L)z+=M[(c[i]-q+26)%26];if(z>bs){bs=z;k[j]=q;}}}else k[j]=rnd(26);}
 vigkey(c,n,k,L,d);double cur=score(d,n);int imp=1;while(imp){imp=0;for(int j=0;j<L;j++){int o=k[j],bq=o;for(int q=0;q<26;q++){k[j]=q;vigkey(c,n,k,L,d);double x=score(d,n);if(x>cur+1e-6){cur=x;bq=q;imp=1;}}k[j]=bq;}}
 vigkey(c,n,k,L,d);keep(d,n,cur);} double pen=best-L*3.3; if(pen>g){g=pen;memcpy(gb,bp,n*sizeof(int));}}best=g;memcpy(bp,gb,n*sizeof(int));}
static void dict(int*c,int n){int d[2000],k[12];for(int w=0;w<nW;w++){int L=strlen(W[w]);for(int j=0;j<L;j++)k[j]=W[w][j]-'A';vigkey(c,n,k,L,d);keep(d,n,score(d,n));}}
static void colenc(int*p,int n,int*k,int L,int*c){int x=0;for(int a=0;a<L;a++)for(int i=k[a];i<n;i+=L)c[x++]=p[i];}
static void coldec(int*c,int n,int*k,int L,int*p){int x=0;for(int a=0;a<L;a++)for(int i=k[a];i<n;i+=L)p[i]=c[x++];}
static void col(int*c,int n){int d[2000],k[40],o[40];for(int L=2;L<=14&&L<n;L++)for(int r=0;r<10;r++){for(int i=0;i<L;i++)k[i]=i;shuf(k,L);coldec(c,n,k,L,d);double cur=score(d,n);
 for(int it=0;it<3000;it++){double T=10.0*(1-it/3000.0)+0.05;memcpy(o,k,sizeof k);int m=rnd(3);if(m==0){int a=rnd(L),b=rnd(L),t=k[a];k[a]=k[b];k[b]=t;}else if(m==1){int a=rnd(L),b=rnd(L),t=k[a];if(a<b)memmove(k+a,k+a+1,(b-a)*sizeof(int));else memmove(k+b+1,k+b,(a-b)*sizeof(int));k[b]=t;}else{int sft=1+rnd(L-1);for(int i=0;i<L;i++)k[i]=o[(i+sft)%L];}
 coldec(c,n,k,L,d);double x=score(d,n);if(x>=cur||U()<exp((x-cur)/T)){cur=x;keep(d,n,x);}else memcpy(k,o,sizeof k);}}}
int main(){FILE*f=fopen("data/train.txt","r");int n=fread(tr,1,sizeof tr,f);fclose(f);static float cn[456976];for(int i=0;i<n;i++)M[tr[i]-'A']++;for(int i=0;i<26;i++)M[i]=log(M[i]/n);
 for(int i=0;i+3<n;i++)cn[(((tr[i]-'A')*26+tr[i+1]-'A')*26+tr[i+2]-'A')*26+tr[i+3]-'A']++;for(int i=0;i<456976;i++)Q[i]=log((cn[i]+0.05)/n);
 f=fopen("data/test.txt","r");nte=fread(te,1,sizeof te,f);fclose(f);f=fopen("data/w.txt","r");while(fscanf(f,"%11s",W[nW])==1)nW++;fclose(f);
 const char*nm[]={"caesar","vig_dictword","substitution","columnar8rand","vig_rand6","vig_rand12","one_time_pad"};int N[]={15,25,40,60,100,150,250,400};int TR=20;
 for(int m=0;m<7;m++){printf("%-14s",nm[m]);for(int a=0;a<8;a++){int L=N[a],ok=0;clock_t t0=clock();for(int t=0;t<TR;t++){int p[2000],c[2000],k[2000];int st=rnd(nte-L);for(int i=0;i<L;i++)p[i]=te[st+i]-'A';
  if(m==0){int q=1+rnd(25);for(int i=0;i<L;i++)c[i]=(p[i]+q)%26;}
  else if(m==2){for(int i=0;i<26;i++)k[i]=i;shuf(k,26);for(int i=0;i<L;i++)c[i]=k[p[i]];}
  else if(m==3){for(int i=0;i<8;i++)k[i]=i;shuf(k,8);colenc(p,L,k,8,c);}
  else{int kl=m==4?6:m==5?12:L;if(m==1){char*w=W[rnd(nW)];kl=strlen(w);for(int i=0;i<kl;i++)k[i]=w[i]-'A';}else for(int i=0;i<kl;i++)k[i]=rnd(26);for(int i=0;i<L;i++)c[i]=(p[i]+k[i%kl])%26;}
  best=-1e18;if(m==0)caesar(c,L);else if(m==1)dict(c,L);else if(m==2)mono(c,L);else if(m==3)col(c,L);else vig(c,L,15);
  ok+=acc(bp,p,L)>=0.9;}
  printf(" %d:%d%%(%.2fs)",L,ok*100/TR,(double)(clock()-t0)/CLOCKS_PER_SEC/TR);fflush(stdout);}puts("");}}
