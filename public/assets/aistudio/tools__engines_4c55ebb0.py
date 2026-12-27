"""Reference engines: every level's solution is computed here, never typed by hand."""
import re,itertools
def cat(*p): return ' '.join(p)
# ---- lexing
def munch(rules,text):
    out=[];i=0
    while i<len(text):
        if text[i]==' ': i+=1; continue
        best=None
        for n,(name,rx) in enumerate(rules):
            for j in range(len(text),i,-1):
                if re.fullmatch(rx,text[i:j]):
                    if not best or j>best[0]: best=(j,name)
                    break
        if not best: out.append({'start':i,'end':i+1,'lexeme':text[i],'token':'ERROR'}); i+=1; continue
        out.append({'start':i,'end':best[0],'lexeme':text[i:best[0]],'token':best[1]}); i=best[0]
    return out
# ---- grammars: list of (lhs,[rhs symbols])
def G(s): return [(l.strip(),r.split()) for l,r in (p.split('->') for p in s.split(';'))]
def fmt(p): return f"{p[0]} -> {' '.join(p[1]) or 'ε'}"
def analyse(P):
    nt=list(dict.fromkeys(l for l,_ in P));F={x:set() for x in nt};W={x:set() for x in nt};W[nt[0]].add('$')
    def first(seq):
        out=set()
        for s in seq:
            f=F[s] if s in F else {s};out|=f-{'ε'}
            if 'ε' not in f: return out
        return out|{'ε'}
    while True:
        before=sum(map(len,F.values()))+sum(map(len,W.values()))
        for l,r in P:
            F[l]|=first(r)
            for i,s in enumerate(r):
                if s in F:
                    f=first(r[i+1:]);W[s]|=f-{'ε'}
                    if 'ε' in f: W[s]|=W[l]
        if before==sum(map(len,F.values()))+sum(map(len,W.values())): break
    table={}
    for n,(l,r) in enumerate(P,1):
        f=first(r)
        for t in (f-{'ε'})|(W[l] if 'ε' in f else set()): table.setdefault((l,t),[]).append(n)
    return nt,F,W,first,table
def terminals(P):
    nt={l for l,_ in P};return list(dict.fromkeys(s for _,r in P for s in r if s not in nt))
def ll_trace(P,toks):
    nt,F,W,first,table=analyse(P);stack=[nt[0],'$'];inp=toks+['$'];steps=[];calls=0;tree=0
    while True:
        top,la=stack[0],inp[0];snap=(list(stack),list(inp))
        if top=='$' and la=='$': steps.append((snap,'accept'));return steps,True
        if top in nt:
            c=table.get((top,la))
            if not c: steps.append((snap,'error'));return steps,False
            assert len(c)==1
            steps.append((snap,'predict '+fmt(P[c[0]-1])));stack=P[c[0]-1][1]+stack[1:]
        elif top==la: steps.append((snap,'match '+la));stack=stack[1:];inp=inp[1:]
        else: steps.append((snap,'error'));return steps,False
# ---- LR
def closure0(P,I):
    I=list(I)
    for i,d in I:
        if d<len(P[i][1]):
            for j,(l,_) in enumerate(P):
                if l==P[i][1][d] and (j,0) not in I: I.append((j,0))
    return I
def item(P,i,d):
    r=P[i][1];return f"{P[i][0]} -> {' '.join(r[:d]+['•']+r[d:])}"
def lr0(P):
    """P[0] is the augmented rule. Numbering follows the exam rule: variables first, then terminals."""
    nt=list(dict.fromkeys(l for l,_ in P[1:]));order=nt+terminals(P)
    states=[closure0(P,[(0,0)])];goto={};k=0
    while k<len(states):
        for X in order:
            J=[(i,d+1) for i,d in states[k] if d<len(P[i][1]) and P[i][1][d]==X]
            if J:
                J=closure0(P,J)
                for n,S in enumerate(states):
                    if set(S)==set(J): break
                else: states.append(J);n=len(states)-1
                goto[(k,X)]=n
        k+=1
    return states,goto
def slr(P):
    states,goto=lr0(P);_,F,W,_,_=analyse(P);nt={l for l,_ in P};act={}
    for n,I in enumerate(states):
        for i,d in I:
            if d<len(P[i][1]):
                t=P[i][1][d]
                if t not in nt: act.setdefault((n,t),set()).add(f's{goto[(n,t)]}')
            elif i==0: act.setdefault((n,'$'),set()).add('acc')
            else:
                for t in W[P[i][0]]: act.setdefault((n,t),set()).add(f'r{i}')
    return states,goto,act,W
def lr_trace(P,toks):
    states,goto,act,_=slr(P);st=[0];inp=toks+['$'];steps=[];forest=[];maxh=0
    while True:
        a=act.get((st[-1],inp[0]))
        snap=(list(st),list(inp),[t for t in forest])
        if not a: steps.append((snap,'error'));return steps,forest,maxh
        assert len(a)==1,a; a=next(iter(a));steps.append((snap,a))
        if a=='acc': return steps,forest,maxh
        if a[0]=='s': st.append(int(a[1:]));forest.append((inp[0],0));inp=inp[1:]
        else:
            l,r=P[int(a[1:])];kids=forest[len(forest)-len(r):] if r else []
            if r: del st[-len(r):];del forest[-len(r):]
            h=1+max([k[1] for k in kids],default=0);maxh=max(maxh,h);forest.append((l,h));st.append(goto[(st[-1],l)])
def lr1(P):
    _,F,W,first,_=analyse(P);nt={l for l,_ in P}
    def clo(I):
        I=set(I);work=list(I)
        while work:
            i,d,a=work.pop()
            r=P[i][1]
            if d<len(r) and r[d] in nt:
                for b in first(r[d+1:]+[a])-{'ε'}:
                    for j,(l,_) in enumerate(P):
                        if l==r[d] and (j,0,b) not in I: I.add((j,0,b));work.append((j,0,b))
        return frozenset(I)
    states=[clo({(0,0,'$')})]
    for I in states:
        for X in sorted({P[i][1][d] for i,d,a in I if d<len(P[i][1])}):
            J=clo({(i,d+1,a) for i,d,a in I if d<len(P[i][1]) and P[i][1][d]==X})
            if J not in states: states.append(J)
    return states
# ---- finite automata
def eclose(nfa,S):
    S=set(S);w=list(S)
    while w:
        q=w.pop()
        for t in nfa.get(q,{}).get('ε',[]):
            if t not in S: S.add(t);w.append(t)
    return frozenset(S)
def subset(nfa,start,alphabet):
    states=[eclose(nfa,[start])];trans=[]
    for k,S in enumerate(states):
        for a in alphabet:
            T=eclose(nfa,{t for q in S for t in nfa.get(q,{}).get(a,[])})
            if T and T not in states: states.append(T)
            trans.append((k,a,states.index(T) if T else None,T))
    return states,trans
# ---- dataflow / liveness
def dataflow(blocks,edges,gen,kill,direction,meet,universe=()):
    IN={b:set() for b in blocks};OUT={b:set() for b in blocks};rounds=[]
    if meet=='and':
        for b in blocks: OUT[b]=set(universe);IN[b]=set(universe)
    for _ in range(20):
        changed=False
        for b in (blocks if direction=='fwd' else blocks[::-1]):
            nb=[x for x,y in edges if y==b] if direction=='fwd' else [y for x,y in edges if x==b]
            src=[(OUT if direction=='fwd' else IN)[n] for n in nb]
            m=set() if not src else (set.intersection(*src) if meet=='and' else set.union(*src))
            r=(m-kill.get(b,set()))|gen.get(b,set())
            i,o=(m,r) if direction=='fwd' else (r,m)
            if (i,o)!=(IN[b],OUT[b]): IN[b],OUT[b]=set(i),set(o);changed=True
        if not changed: return IN,OUT
    raise ValueError('no fixpoint')
def liveness(code,live_out):
    """code: list of (def_or_None,[uses]). returns live set AFTER each line and next-use info."""
    live=set(live_out);nextu={};after=[None]*len(code);info=[None]*len(code)
    for k in range(len(code)-1,-1,-1):
        d,u=code[k];after[k]=set(live)
        info[k]={v:{'live':v in live,'next':nextu.get(v)} for v in ([d] if d else [])+u}
        if d: live.discard(d);nextu.pop(d,None)
        for v in u: live.add(v);nextu[v]=k+1
    return after,info,live
def interference(code,live_out):
    after,_,entry=liveness(code,live_out);E=set()
    for (d,u),lv in zip(code,after):
        if d:
            for v in lv:
                if v!=d: E.add(tuple(sorted((d,v))))
    for a,b in itertools.combinations(sorted(entry),2): E.add((a,b))
    return sorted(E)
def chromatic(nodes,edges):
    for k in range(1,len(nodes)+1):
        for c in itertools.product(range(k),repeat=len(nodes)):
            m=dict(zip(nodes,c))
            if all(m[a]!=m[b] for a,b in edges): return k,m
# ---- tiny interpreter used to prove that an optimisation keeps behaviour
def run(lines,env):
    env=dict(env);labels={l.split(':')[0]:i for i,l in enumerate(lines) if ':' in l};pc=0;out=[];n=0
    while pc<len(lines):
        n+=1;assert n<10000
        s=lines[pc].split(':',1)[-1].strip();pc+=1
        if not s: continue
        if s.startswith('print '): out.append(env[s[6:]])
        elif s.startswith('goto '): pc=labels[s[5:]]
        elif s.startswith('if '):
            c,l=s[3:].split(' goto ')
            if eval(c,{},env): pc=labels[l]
        else:
            v,e=s.split('=',1);env[v.strip()]=eval(e,{},env)
    return out
