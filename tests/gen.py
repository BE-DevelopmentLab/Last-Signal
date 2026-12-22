import re,glob,os,math,base64,json,sys
b=sys.argv[1];out=sys.argv[2];T=''
for f in sorted(glob.glob(b+'/g/gutenberg/*.txt')):
    n=os.path.basename(f)
    if any(k in n for k in('bible','shakes','milton','blake','whitman')):continue
    T+=re.sub('[^A-Z]','',open(f,encoding='latin1').read().upper())
n=len(T);A=[ord(c)-65 for c in T];C=[0]*456976;M=[0]*26
for a in A:M[a]+=1
i=(A[0]*26+A[1])*26+A[2]
for x in A[3:]:
    i=(i%17576)*26+x;C[i]+=1
lo=math.log(.05/n);S=16.0
q=bytes(min(255,round((math.log((c+.05)/n)-lo)*S)) for c in C)
w=[x.strip().upper() for x in open(b+'/words.txt')];w=[x for x in w if 4<=len(x)<=10 and x.isalpha()]
open(out,'w').write('// Generated from public domain books (Project Gutenberg texts in NLTK) and a common-word list. Do not edit by hand.\n// QUAD_B64: log frequency of every four-letter group, one byte each. value = QUAD_LO + byte / QUAD_S\nconst QUAD_LO=%.6f,QUAD_S=%g;\nconst MONO=%s;\nconst WORDS="%s";\nconst QUAD_B64="%s";\n'%(lo,S,json.dumps([round(math.log(m/n),4) for m in M]),' '.join(w),base64.b64encode(q).decode()))
print(n,len(w),max(q))
