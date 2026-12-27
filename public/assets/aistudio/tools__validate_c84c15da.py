#!/usr/bin/env python3
"""Usage: python3 tools/validate.py  (stdlib only). Writes qa/validation_report.md."""
import json,re,glob,os,ast,itertools,collections
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def load(p): return json.load(open(os.path.join(R,p),encoding='utf-8'))
errors=[];solved=set()
def walk(o,pre):
    if isinstance(o,dict):
        if str(o.get('id','')).startswith(pre): yield o; return
        for v in o.values(): yield from walk(v,pre)
    elif isinstance(o,list):
        for v in o: yield from walk(v,pre)
# minimal JSON Schema subset used by this project
def check(v,s,root,path):
    if '$ref' in s:
        doc,_,ptr=s['$ref'].partition('#')
        if doc: root=load('schemas/'+doc.split('/')[-1])
        t=root
        for k in filter(None,ptr.split('/')): t=t[k]
        return check(v,t,root,path)
    e=[]
    types={'object':dict,'array':list,'string':str,'integer':int,'number':(int,float),'boolean':bool,'null':type(None)}
    if 'type' in s:
        ts=s['type'] if isinstance(s['type'],list) else [s['type']]
        if not any(isinstance(v,types[t]) for t in ts): return [path+': type']
    if 'const' in s and v!=s['const']: e.append(path+': const')
    if 'enum' in s and v not in s['enum']: e.append(path+': enum')
    if isinstance(v,str):
        if 'pattern' in s and not re.search(s['pattern'],v): e.append(path+': pattern')
        if len(v)<s.get('minLength',0): e.append(path+': minLength')
    if isinstance(v,(int,float)):
        if v<s.get('minimum',v) or v>s.get('maximum',v): e.append(path+': range')
    if isinstance(v,dict):
        e+=[f'{path}: missing {k}' for k in s.get('required',[]) if k not in v]
        for k,x in v.items():
            a=s.get('additionalProperties')
            if k in s.get('properties',{}): e+=check(x,s['properties'][k],root,path+'.'+k)
            elif a is False: e.append(f'{path}: extra {k}')
            elif isinstance(a,dict): e+=check(x,a,root,path+'.'+k)
    if isinstance(v,list):
        if len(v)<s.get('minItems',0): e.append(path+': minItems')
        if len(v)>s.get('maxItems',len(v)): e.append(path+': maxItems')
        if s.get('uniqueItems') and len({json.dumps(x,sort_keys=True) for x in v})<len(v): e.append(path+': unique')
        if 'items' in s:
            for i,x in enumerate(v): e+=check(x,s['items'],root,f'{path}[{i}]')
        if 'contains' in s and not any(not check(x,s['contains'],root,path) for x in v): e.append(path+': contains')
    for x in s.get('allOf',[]): e+=check(v,x,root,path)
    if 'oneOf' in s and sum(not check(v,x,root,path) for x in s['oneOf'])!=1: e.append(path+': oneOf')
    if 'if' in s and not check(v,s['if'],root,path): e+=check(v,s.get('then',{}),root,path)
    return e

files=sorted(glob.glob(R+'/curriculum/packs/*.json'))
primary=[f for f in files if 'topdown' not in f]
for f,sch in [(f,'lesson_pack') for f in files]+[(R+'/curriculum/coverage_matrix.json','coverage_matrix'),(R+'/curriculum/syllabus.json','syllabus')]:
    S=load(f'schemas/{sch}.schema.json');errors+=check(load(f),S,S,os.path.basename(f))[:10]
M=load('curriculum/coverage_matrix.json')
ch=[c for f in primary for c in walk(load(f),'ch.')]
tb=[t for f in primary for t in walk(load(f),'tb.')]
C={c['id'][3:]:c for c in ch}
for i,n in collections.Counter(c['id'] for f in files for c in walk(load(f),'ch.')).items():
    if n>1: errors.append('duplicate id '+i)
# references
ids={c['id'] for c in ch}|{t['id'] for t in tb}
for x in M['concepts']+M['traps']+M['missing_slide_items']:
    for k in ('linked_challenges','linked_teaching_blocks','resolved_by_teaching_blocks'):
        errors+=[f"{x['id']}: dangling {r}" for r in x.get(k,[]) if r not in ids]
for x in M['concepts']:
    if (len(x['linked_challenges'])<2 or not x['linked_teaching_blocks']): errors.append(x['id']+': under-covered')
for x in M['traps']:
    if not x['linked_challenges']: errors.append(x['id']+': no challenge')
known={x['id'] for x in M['concepts']+M['traps']}
for c in ch: errors+=[f"{c['id']}: unknown {r}" for r in c['linked_concepts']+c['linked_traps'] if r not in known]
# choice questions
pos=collections.Counter();longest=0;n=0
for c in ch:
    g=c['grading']
    if g['engine']!='choice_exact': continue
    o=[x['id'] for x in c['options']];cor=g['correct_option_ids']
    if not set(cor)<=set(o) or set(g['distractor_explanations'])!=set(o)-set(cor): errors.append(c['id']+': option ids')
    L={x['id']:len(x['label']['he']) for x in c['options']}
    if len({(x['label']['he'],x['label'].get('ltr_block')) for x in c['options']})<len(o): errors.append(c['id']+': duplicate option')
    n+=1;pos[cor[0]]+=1
    longest+=all(L[cor[0]]>v for k,v in L.items() if k!=cor[0])
if max(pos.values())>0.3*n: errors.append(f'answer position bias {dict(pos)}')
if longest>0.3*n: errors.append(f'length bias {longest}/{n}')
# solvers
def expect(cid,cond,what):
    solved.add(cid)
    if not cond: errors.append(f'{cid}: solver disagrees ({what})')
def key(cid): return C[cid]['grading']
def sets(cid): return {k:set(v) for k,v in key(cid)['canonical_sets'].items()}
rules=['a','abb','a*b+','abab']
def first(w): return next((i+1 for i,r in enumerate(rules) if re.fullmatch(r,w)),None)
cid='01-lexical.sim-abba-vs-abaa'
for k,v in sets(cid).items():
    for w in v: expect(cid,first(w)==(None if k=='NO_MATCH' else int(k[0])),w)
cid='01-lexical.thompson-nfa-exam'
for k,v in sets(cid).items():
    for w in v:
        p=next(w[:i] for i in range(len(w),0,-1) if first(w[:i])); expect(cid,first(p)==int(k[-1]),w)
cid='01-lexical.token-vs-lexeme-exam'
for k,v in sets(cid).items():
    for w in v:
        got='ID' if re.fullmatch(r'[_a-zA-Z]\w*',w) else 'NUM' if re.fullmatch(r'[0-9]+',w) else 'ERROR'; expect(cid,got==k,w)
cid='01-lexical.subset-dfa-edge';d=key(cid)['canonical_dfa']
for l in range(9):
    for w in map(''.join,itertools.product('ab',repeat=l)):
        q=d['start_state']
        for a in w: q=d['transitions'][q][a]
        expect(cid,(q in d['accept_states'])==bool(re.fullmatch('a*b+',w)),w)
cid='02-recursive-descent.lr-lf-exam'
for k,v in sets(cid).items():
    for w in v: expect(cid,bool(re.fullmatch('ba*',w.replace('ε','')))==(k=='ACCEPT'),w)
def tree(e):
    if isinstance(e,ast.Constant): return e.value
    return {'op':{ast.Add:'+',ast.Sub:'-',ast.Mult:'*'}[type(e.op)],'left':tree(e.left),'right':tree(e.right)}
for cid,x in [('02-recursive-descent.parse-tree-vs-ast-basic','(2+3)*4'),('02-recursive-descent.left-assoc-ast-edge','10-3-2'),('02-recursive-descent.sim-ast-precedence','1+2*3-4')]:
    expect(cid,tree(ast.parse(x,mode='eval').body)==key(cid)['expected_json_tree'],x)
def ll1(P):
    nt={l for l,_ in P};F={x:set() for x in nt};W={x:set() for x in nt};W[P[0][0]].add('$')
    def fs(a):
        out=set()
        for s in a:
            f=F[s] if s in nt else {s};out|=f-{'ε'}
            if 'ε' not in f: return out
        return out|{'ε'}
    for _ in range(20):
        for l,r in P:
            F[l]|=fs(r)
            for i,s in enumerate(r):
                if s in nt:
                    f=fs(r[i+1:]);W[s]|=f-{'ε'}
                    if 'ε' in f: W[s]|=W[l]
    T={}
    for i,(l,r) in enumerate(P,1):
        f=fs(r)
        for t in (f-{'ε'})|(W[l] if 'ε' in f else set()): T.setdefault(f'{l}::{t}',[]).append(str(i))
    return F,W,T
def g(s): return [tuple(x.split('>')) for x in s.split()]
F,W,T=ll1(g('S>Ad A>BC B>b B> C>c C>'))
cid='03-ll-parsing.nullable-basic';expect(cid,sets(cid)['NULLABLE']=={x for x in F if 'ε' in F[x]},'nullable')
cid='03-ll-parsing.follow-cascade-edge'
for k,v in sets(cid).items(): expect(cid,v==(F if k.startswith('FIRST') else W)[k[-2]],k)
for cid,gr in [('03-ll-parsing.table-fill-basic','S>ABc A>a A> B>b B>'),('03-ll-parsing.conflict-cell-edge','S>Aab A>a A>'),('03-ll-parsing.sim-table-cyc','S>Ad A>BC B>b B> C>c C>')]:
    expect(cid,ll1(g(gr))[2]=={k:sorted(v) for k,v in key(cid)['expected_cells'].items()},'table')
def lr0_states(P):
    nt={l for l,_ in P}
    def clo(I):
        I=set(I)
        while True:
            new={(j,0) for i,d in I if d<len(P[i][1]) for j,(l,_) in enumerate(P) if l==P[i][1][d]}-I
            if not new: return frozenset(I)
            I|=new
    states=[clo({(0,0)})]
    for I in states:
        for X in sorted({P[i][1][d] for i,d in I if d<len(P[i][1])}):
            J=clo({(i,d+1) for i,d in I if d<len(P[i][1]) and P[i][1][d]==X})
            if J not in states: states.append(J)
    return states
for cid in ['04-lr-parsing.automaton-edge','04-lr-parsing.sim-assign-state-count']:
    P=[(p.split('->')[0].strip(),p.split('->')[1].split()) for p in key(cid)['augmented_grammar']]
    expect(cid,len(lr0_states(P))==key(cid)['canonical_state_count'],'state count')
def flow(nodes,edges,gen,kill,meet,U=()):
    IN={n:set() for n in nodes};OUT={n:set(U) for n in nodes}
    for _ in range(20):
        for n in nodes:
            s=[OUT[a] for a,b in edges if b==n]
            IN[n]=set() if not s else set.intersection(*s) if meet=='and' else set.union(*s)
            OUT[n]=(IN[n]-kill.get(n,set()))|gen.get(n,set())
    return IN,OUT
def same(cid,IO):
    IN,OUT=IO;k=key(cid)
    expect(cid,all(IN[n]==set(k['expected_in'][n]) and OUT[n]==set(k['expected_out'][n]) for n in IN),'fixpoint')
dia=[('B1','B2'),('B1','B3'),('B2','B4'),('B3','B4')];B=['B1','B2','B3','B4']
same('09-global-opt.reaching-defs-basic',flow(B[:2],dia[:1],{'B1':{'d1'},'B2':{'d2'}},{'B1':{'d1','d2'},'B2':{'d1','d2'}},'or'))
same('09-global-opt.dominators-basic',flow(B,dia,{n:{n} for n in B},{},'and',B))
same('09-global-opt.sim-avail-expr-cfg',flow(B,dia,{'B1':{'a+b'},'B3':{'a+b'}},{'B2':{'a+b'}},'and',['a+b']))
cid='09-global-opt.liveness-selfref-trap';expect(cid,set(key(cid)['expected_in']['B1'])=={'x'}|({'y'}-{'x'}),'liveness')
def leaders(n,jumps): return {str(x) for x in {1}|set(jumps.values())|{l+1 for l in jumps if l<n}}
for cid,size,j in [('08-basic-blocks.leaders-basic',4,{3:2}),('08-basic-blocks.sim-leaders-count',5,{2:5,4:2})]:
    expect(cid,sets(cid)['leaders']==leaders(size,j),'leaders')
# report
eng=collections.Counter(c['grading']['engine'] for c in ch)
manual=sorted(c['id'] for c in ch if c['grading']['engine']!='choice_exact' and c['id'][3:] not in solved)
rep=['# Validation report (generated by tools/validate.py)','',f"Status: {'PASS' if not errors else 'FAIL'}, {len(errors)} errors",'',
f'- Primary challenges: {len(ch)}; teaching blocks: {len(tb)}; engines: {dict(eng)}',
f'- Choice answer positions: {dict(sorted(pos.items()))}; correct answer strictly longest: {longest}/{n}',
f'- Answer keys re-solved by code: {len(solved)}',
f'- NOT re-solved by code: {len(manual)} non-choice challenges (listed below) and all {n} choice questions','',
'## Not machine-verified','']+[f'- `{m}`' for m in manual]
if errors: rep+=['','## Errors','']+['- '+e for e in errors]
os.makedirs(R+'/qa',exist_ok=True)
open(R+'/qa/validation_report.md','w',encoding='utf-8').write('\n'.join(rep)+'\n')
print('\n'.join(rep[:9]));print('\n'.join(errors[:40]))

# ---- game layer checks (appended)
def game_checks():
    out=[]
    L=json.load(open(R+'/game/levels.json',encoding='utf-8'))['levels'];Bd=json.load(open(R+'/game/building.json',encoding='utf-8'))
    ids={l['id'] for l in L}
    for l in L:
        k=l['renderer']
        if k=='steps':
            if not l['steps']: out.append(l['id']+': no steps')
            for s in l['steps']:
                if not set(s['answer'])<=set(s['choices']) or len(set(s['choices']))<2: out.append(l['id']+': bad step')
        elif k=='router':
            if any(i['bin'] not in l['bins'] for i in l['items']): out.append(l['id']+': bad bin')
            if len({i['bin'] for i in l['items']})<2: out.append(l['id']+': one-bin router')
        elif k=='table':
            for r_,c in l['answer'].items():
                if r_ not in l['rows'] or set(c)-set(l['columns']): out.append(l['id']+': bad table')
        elif k=='slots':
            if not any('answer' in x for x in l['lines']): out.append(l['id']+': no slots')
            for x in l['lines']:
                if 'answer' in x and x['answer'] not in x['options']: out.append(l['id']+': slot answer')
        elif k=='cutter':
            if not l['solution'] or ''.join(t['lexeme'] for t in l['solution'])!=l['input'].replace(' ',''): out.append(l['id']+': cutter mismatch')
        elif k=='color':
            m=l['example_solution']
            if any(m[a]==m[b] for a,b in l['edges']) or len(set(m.values()))>l['k']: out.append(l['id']+': color')
    allch={c['id'] for f in primary for c in walk(json.load(open(f)),'ch.')};alltb={t['id'] for f in primary for t in walk(json.load(open(f)),'tb.')}
    for fl in Bd['floors']:
        for rm in fl['rooms']:
            for t in rm['stations']['tasks']:
                if t not in ids: out.append('missing level '+t)
            for t in rm['stations']['learn']:
                if t not in alltb: out.append('missing tb '+t)
            for t in rm['stations']['door_riddle']+rm['stations']['workshop']:
                if t not in allch: out.append('missing ch '+t)
        for t in fl['guardian']['challenge_ids']:
            if t not in allch: out.append('missing guardian '+t)
    for w in Bd['exam_floor']['wings']:
        for t in w.get('pool',[]):
            if t not in allch: out.append('missing pool '+t)
        for t in w.get('level_ids',[]):
            if t not in ids: out.append('missing exam level '+t)
    return out,len(L)
_e,_n=game_checks()
errors+=_e
if _e: print('GAME ERRORS',_e[:20])
print('game levels checked:',_n)
rp=open(R+'/qa/validation_report.md',encoding='utf-8').read().replace('Status: PASS, 0 errors',f"Status: {'PASS' if not errors else 'FAIL'}, {len(errors)} errors (incl. {_n} game levels)",1)
open(R+'/qa/validation_report.md','w',encoding='utf-8').write(rp)
raise SystemExit(bool(errors))
