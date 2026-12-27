#!/usr/bin/env python3
"""python3 tools/build_game.py -> regenerates game/*.json from engines.py and the lesson packs."""
import json,re,glob,os,random,itertools,ast
from engines import *
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rng=random.Random(151131);LV={}
def S(x): return sorted(x)
def step(show,ask,choices,answer,why,multi=False):
    ans=answer if isinstance(answer,list) else [answer]
    ch=list(dict.fromkeys(list(choices)+([] if multi else ans)));assert set(ans)<=set(ch),(ask,ans,ch);rng.shuffle(ch)
    assert len(ch)>1,(ask,ch)
    return {'show':show,'ask_he':ask,'choices':ch,'answer':ans,'multi':multi,'why_he':why}
def level(room,renderer,title,goal,**payload):
    n=len([k for k in LV if k.startswith(room+'.L')])+1
    LV[f'{room}.L{n}']={'id':f'{room}.L{n}','room':room,'renderer':renderer,'difficulty':n,'title_he':title,'goal_he':goal,**payload}
def router(room,title,goal,bins,items): level(room,'router',title,goal,bins=bins,items=[{'label':a,'bin':b,'why_he':w} for a,b,w in items])
def table(room,title,goal,show,cols,rows,cells,chips,why):
    level(room,'table',title,goal,show=show,columns=cols,rows=rows,chips=chips,answer=cells,why_he=why)
def slots(room,title,goal,show,lines,why):
    """lines: str (fixed) or (prefix, options, answer, why)."""
    L=[]
    for x in lines:
        if isinstance(x,str): L.append({'fixed':x})
        else:
            p,o,a,w=x;assert a in o;o=list(o);rng.shuffle(o);L.append({'prefix':p,'options':o,'answer':a,'why_he':w})
    level(room,'slots',title,goal,show=show,lines=L,why_he=why)
# ===== floor 0
r='00-intro.pipeline-and-errors'
router(r,'מסוע השלבים','כל תוצר יוצא מתחנה אחרת. שלחו כל ארגז לתחנה שמייצרת אותו.',['Lexical','Syntax','Semantic','IR','CodeGen'],
 [('ID EQ ID MULT ID','Lexical','Token Stream נוצר ב־Lexer.'),('עץ =(x, *(b,b))','Syntax','AST נבנה ב־Parser.'),('MULT : type float','Semantic','טיפוסים מתווספים בניתוח הסמנטי.'),('R1 = b * b','IR','קוד תלת־כתובתי הוא IR.'),('mov eax, 2','CodeGen','הוראת מכונה.'),('NUM(4)','Lexical','Token מספרי.')])
router(r,'אזעקת שגיאות','שגיאה בדרך! נתבו כל אחת לשלב המוקדם ביותר שתופס אותה לפני שהאזעקה מצלצלת.',['Lexical','Syntax','Semantic','Runtime'],
 [('pi = 3.141.562','Lexical','אין Token חוקי כזה.'),('x = / oranges','Syntax','חסר אופרנד שמאלי.'),('x = 4 * "oranges"','Semantic','אי־התאמת טיפוסים.'),('y = 100 / read()','Runtime','הערך ידוע רק בריצה.'),('pi = 3oranges','Lexical','מזהה פגום.'),('x = 3 oranges','Syntax','חסר אופרטור.'),('use of undeclared y','Semantic','טבלת הסמלים מגלה זאת.')])
r='00-intro.compiler-vs-interpreter'
router(r,'שני מסלולים','נתבו כל משפט למכונה הנכונה: Compiler, Interpreter או שניהם.',['Compiler','Interpreter','Both'],
 [('מפיק executable','Compiler','התוצר הוא קובץ להרצה.'),('מבצע את התוכנית בעצמו','Interpreter','אין שלב ביניים של קובץ.'),('מבצע Lexical Analysis','Both','שניהם צריכים Front End.'),('צריך את הקלט כדי לעבד','Interpreter','הוא מריץ תוך כדי.'),('בונה AST','Both','ניתוח המקור משותף.'),('מקצה רגיסטרים לקובץ היעד','Compiler','חלק מה־Back End.')])
router(r,'מה משתנה כשמשנים שורה','שינוי קטן בקוד המקור. מה חייבים לעשות בכל גישה?',['Compiler','Interpreter','Both'],
 [('להדר מחדש לפני ההרצה','Compiler','ה־executable הישן לא מכיר את השינוי.'),('להריץ שוב עם המקור החדש','Interpreter','המקור הוא הקלט של המנוע.'),('לנתח את השורה מחדש','Both','Front End רץ בשתי הגישות.'),('לשמור קובץ הרצה חדש','Compiler','רק הידור מייצר קובץ.')])
# ===== floor 1
RULES={'1':[('IF','if'),('ID','[a-z_][a-z0-9_]*'),('NUM','[0-9]+'),('ASSIGN','='),('EQ','=='),('PLUS',r'\+'),('INC',r'\+\+')],
       '2':[('ARROW','->'),('DEC','--'),('MINUS_EQ','-='),('MINUS','-'),('GT','>'),('ID','[a-z]+'),('NUM',r'[0-9]+(\.[0-9]+)?'),('DOT',r'\.')]}
def cutter(room,title,goal,rules,text):
    level(room,'cutter',title,goal,rules=[{'token':a,'regex':b} for a,b in rules],input=text,solution=munch(rules,text))
r='01-lexical.tokens-and-regex'
cutter(r,'חותך הטוקנים','סמנו חתכים בזרם התווים ותנו לכל קטע את ה־Token שלו.',RULES['1'],'x = 42 + y')
cutter(r,'מלכודות המילים השמורות','אורך קודם, ואחר כך סדר הכללים.',RULES['1'],'iffy == if ++ a1 + 7')
r='01-lexical.maximal-munch-flex'
cutter(r,'Maximal Munch','תמיד ההתאמה הארוכה ביותר.',RULES['2'],'a-->b-=1')
cutter(r,'זרם משובש','יש תו לא חוקי ומספר שנקטע. מה ה־Lexer יפלוט?',RULES['2'],'x--1.5->y.?-3.')
r='01-lexical.regex-to-nfa-dfa'
def dfa_level(title,nfa,start,acc,alpha):
    states,trans=subset(nfa,start,alpha);nm=lambda T:'{'+','.join(map(str,S(T)))+'}' if T else '∅'
    allq=S({start,acc}|set(nfa)|{t for d in nfa.values() for v in d.values() for t in v})
    arrows=[f'{q} --{a}--> {t}' for q,d in nfa.items() for a,v in d.items() for t in v]
    steps=[step({'NFA':arrows},f'אספו את ε-closure של מצב ההתחלה {start}.',[str(q) for q in allq],[str(q) for q in S(states[0])],'מצב ההתחלה של ה־DFA כולל כל מה שנגיש ב־ε.',True)]
    for k,a,n,T in trans:
        steps.append(step({'NFA':arrows,'מצב DFA נוכחי':[f'D{k} = {nm(states[k])}']},f'קוראים את {a}. אילו מצבי NFA נאספים? (ייתכן שאף אחד)',[str(q) for q in allq],[str(q) for q in S(T)],f'move ואז ε-closure נותנים {nm(T)}.',True))
    level(r,'steps',title,f'בנו DFA ב־Subset Construction. מקבל: מצב שמכיל את {acc}.',steps=steps,dfa={'states':[nm(x) for x in states],'accepting':[i for i,x in enumerate(states) if acc in x],'transitions':[[k,a,n] for k,a,n,_ in trans]})
dfa_level('ab*',{1:{'a':[2]},2:{'ε':[3]},3:{'b':[3]}},1,3,['a','b'])
dfa_level('a(b|c)*',{1:{'a':[2]},2:{'ε':[3,8]},3:{'ε':[4,6]},4:{'b':[5]},6:{'c':[7]},5:{'ε':[8]},7:{'ε':[8]},8:{'ε':[3]}},1,8,['a','b','c'])
# ===== floor 2
def ast_level(room,title,expr):
    t=ast.parse(expr,mode='eval').body;ops={ast.Add:'+',ast.Sub:'-',ast.Mult:'*'};steps=[];order=[]
    def walk(n):
        if isinstance(n,ast.Constant): return str(n.value)
        a=walk(n.left);b=walk(n.right);o=ops[type(n.op)];order.append((a,o,b));return f'{o}({a},{b})'
    full=walk(t);done=[]
    for i,(a,o,b) in enumerate(order):
        here=f'{o}({a},{b})';cands=[f'{y}({x},{z})' for x,y,z in order[i:]]+[f'{o}({b},{a})']+[f'{q}({a},{b})' for q in '+-*' if q!=o]
        steps.append(step({'ביטוי':[expr],'צמתים שכבר חושלו':done[:]},'איזה צומת מחשלים עכשיו? (הבא בסדר החישוב, משמאל לימין)',cands[:4] if here in cands[:4] else cands[:3]+[here],here,'קדימות ואסוציאטיביות קובעות מה מחושב קודם; מה שמחושב אחרון הוא השורש.'));done.append(here)
    level(room,'steps',title,'בנו את ה־AST מלמטה למעלה.',steps=steps,result=full)
r='02-recursive-descent.cfg-parse-tree-ast'
ast_level(r,'נפחיית העצים','2 + 3 * 4');ast_level(r,'אסוציאטיביות שמאלית','10 - 3 - 2 * (1 + 4)')
r='02-recursive-descent.left-recursion-and-factoring'
slots(r,'ניתוק הלולאה','הדקדוק גורם לרקורסיה אינסופית. חברו אותו מחדש.',{'דקדוק מקורי':['E -> E + T | T']},
 [('E ->',["T E'","E' T","E T","+ T E'"],"T E'",'מתחילים ב־β, שאינו פותח ב־E.'),("E' ->",["+ T E' | ε","T + E' | ε","+ T E'","E' + T | ε"],"+ T E' | ε",'ה־α חוזר ברקורסיה ימנית, ו־ε עוצר.')],'A→Aα|β הופך ל־A→βA\', A\'→αA\'|ε.')
slots(r,'Left Factoring','שתי חלופות מתחילות אותו דבר. דחו את ההחלטה.',{'דקדוק מקורי':['S -> if E then S else S | if E then S | x']},
 [('S ->',["if E then S S' | x","if S' | x","S' else S | x","if E then S S'"],"if E then S S' | x",'מוציאים את התחילית המשותפת הארוכה ביותר.'),("S' ->",["else S | ε","else S","if E then | ε","S else | ε"],"else S | ε",'הזנב השונה: else S או כלום.')],'התחילית המשותפת יוצאת החוצה וההכרעה נדחית.')
LLG=G("E -> T Ep; Ep -> + T Ep; Ep -> ; T -> id; T -> ( E )")
def rd_level(room,title,toks):
    nt,F,W,first,tab=analyse(LLG);steps=[];stack=[];inp=toks+['$']
    name=lambda x:{'Ep':"E'"}.get(x,x)
    acts=['call E()',"call E'()",'call T()','match(id)','match(+)','match(()','match())','return','error']
    def show(): return {'קוד':[fmt(p).replace('Ep',"E'") for p in LLG],'Call Stack':[name(x)+'()' for x in stack] or ['(ריק)'],'קלט':[' '.join(inp)]}
    def do(ask_act,why):
        d=rng.sample([a for a in acts if a!=ask_act],3)
        steps.append(step(show(),'מה המנתח עושה עכשיו?',d,ask_act,why))
    def call(x):
        do(f'call {name(x)}()',f'כדי לגזור את {name(x)} קוראים לפונקציה שלו.');stack.append(x)
        c=tab.get((x,inp[0]));assert c;rhs=LLG[c[0]-1][1]
        for s in rhs:
            if s in nt: call(s)
            else: assert inp[0]==s;do(f'match({s})',f'הטרמינל {s} תואם ל־lookahead ולכן צורכים אותו.');inp.pop(0)
        do('return',f'{name(x)} סיים'+(' (בחר ב־ε).' if not rhs else '.'));stack.pop()
    call('E')
    level(room,'steps',title,'אתם ה־Recursive Descent. כל קריאה פותחת חדר במורד המחסנית.',steps=steps)
r='02-recursive-descent.backtracking-and-recursive-descent'
rd_level(r,'ירידה ראשונה',['id','+','id']);rd_level(r,'סוגריים',['(','id','+','id',')'])
# ===== floor 3
def sets_level(room,title,g):
    P=G(g);nt,F,W,_,_=analyse(P)
    chips=[t for t in terminals(P)]+['ε','$','YES','NO']
    table(room,title,'מלאו את Nullable, FIRST ו־FOLLOW עד Fixpoint.',{'דקדוק':[fmt(p) for p in P]},['Nullable','FIRST','FOLLOW'],nt,
      {x:{'Nullable':['YES' if 'ε' in F[x] else 'NO'],'FIRST':S(F[x]),'FOLLOW':S(W[x])} for x in nt},chips,'חוזרים על הכללים עד שאף קבוצה לא משתנה.')
r='03-ll-parsing.nullable-first-follow'
sets_level(r,'מעבדת הקבוצות','S -> A d; A -> B C; B -> b; B -> ; C -> c; C -> ')
sets_level(r,'שרשרת ε','S -> A B C; A -> a A; A -> b; B -> c B; B -> ; C -> d C; C -> e')
def ptable(room,title,g):
    P=G(g);nt,F,W,_,tab=analyse(P);cols=terminals(P)+['$']
    table(room,title,'הציבו את מספרי הכללים. תא עם שני כללים הוא Conflict.',{'כללים':[f'({i}) {fmt(p)}' for i,p in enumerate(P,1)]},cols,nt,
      {x:{t:[str(n) for n in tab.get((x,t),[])] for t in cols} for x in nt},[str(i) for i in range(1,len(P)+1)],'כלל נכנס לעמודות FIRST של צד ימין, ואם הוא Nullable גם לעמודות FOLLOW.')
r='03-ll-parsing.parse-table-and-conflicts'
ptable(r,'יציקת הטבלה','S -> a A b; A -> c A; A -> ');ptable(r,'קונפליקט בתא','S -> A a b; A -> a; A -> ')
r='03-ll-parsing.pda-and-error-recovery'
def ll_level(title,g,toks):
    P=G(g);tr,ok=ll_trace(P,toks);acts=['predict '+fmt(p) for p in P]+['match '+t for t in terminals(P)]+['accept','error']
    steps=[step({'כללים':[fmt(p) for p in P],'Stack (ראש משמאל)':[' '.join(st)],'קלט':[' '.join(i)]},'איזו ידית מושכים?',rng.sample([x for x in acts if x!=a],min(3,len(acts)-1)),a,
      'ראש המחסנית וה־lookahead קובעים מהלך יחיד.') for (st,i),a in tr]
    level(r,'steps',title,'הפעילו את ה־PDA.',steps=steps,accepted=ok)
ll_level('מכונת הניבוי','S -> a S b; S -> c',list('aacbb'))
ll_level('קלט פגום','S -> A B C; A -> a A; A -> b; B -> c B; B -> ; C -> d C; C -> e',list('aabcdd'))
# ===== floor 4
AUG=G("S' -> S; S -> a S b; S -> c")
def items_level(room,title,P):
    states,goto=lr0(P);I=lambda s:[item(P,i,d) for i,d in s]
    every=[item(P,i,d) for i in range(len(P)) for d in range(len(P[i][1])+1)]
    steps=[step({'דקדוק':[fmt(p) for p in P]},f"אספו את Closure({item(P,0,0)}).",every,I(states[0]),'נקודה לפני משתנה מוסיפה את כל הכללים שלו.',True)]
    seen={0}
    for (k,X),n in goto.items():
        if n in seen: continue
        seen.add(n)
        steps.append(step({'דקדוק':[fmt(p) for p in P],f'I{k}':I(states[k])},f'אילו פריטים נמצאים ב־GOTO(I{k}, {X})?',every,I(states[n]),f'מזיזים את הנקודה מעבר ל־{X} ואז Closure. התוצאה היא I{n}.',True))
    level(room,'steps',title,'אספו את כל קבוצות הפריטים של LR(0).',steps=steps,state_count=len(states))
r='04-lr-parsing.lr0-closure-goto'
items_level(r,'אספן הפריטים',AUG);items_level(r,'ביטויים',G("E' -> E; E -> E + T; E -> T; T -> id"))
def lr_level(room,title,P,toks):
    states,goto,act,_=slr(P);tr,_,_=lr_trace(P,toks)
    cols=terminals(P)+['$']+[x for x in dict.fromkeys(l for l,_ in P[1:])]
    tbl=['state | '+' | '.join(cols)]+[f'{n} | '+' | '.join('/'.join(act.get((n,c),[])) or (str(goto[(n,c)]) if (n,c) in goto else '.') for c in cols) for n in range(len(states))]
    acts=S({a for v in act.values() for a in v})+['error']
    steps=[step({'כללים':[f'({i}) {fmt(p)}' for i,p in enumerate(P)],'טבלת SLR':tbl,'Stack':[' '.join(map(str,st))],'יער':[' '.join(f for f,_ in fo) or '(ריק)'],'קלט':[' '.join(i)]},
      'Shift, Reduce או Accept?',rng.sample([x for x in acts if x!=a],3),a,'המצב בראש המחסנית והאסימון הבא קובעים את התא בטבלה.') for (st,i,fo),a in tr]
    level(room,'steps',title,'הרכיבו את העץ מלמטה.',steps=steps)
r='04-lr-parsing.slr-tables-and-trace'
lr_level(r,'ידיות Shift ו־Reduce',AUG,list('aacbb'));lr_level(r,'קדימויות בדקדוק',G("E' -> E; E -> E + T; E -> T; T -> T * F; T -> F; F -> id"),['id','+','id','*','id'])
r='04-lr-parsing.lr1-lalr-hierarchy'
def lalr_level(title,g):
    P=G(g);st=lr1(P);core=lambda s:frozenset((i,d) for i,d,_ in s);groups={}
    for k,s in enumerate(st): groups.setdefault(core(s),[]).append(k)
    show=lambda k:[f"{item(P,i,d)} , {'/'.join(S(a for j,e,a in st[k] if (j,e)==(i,d)))}" for i,d in S(core(st[k]))]
    steps=[];anyc=False
    for c,ks in groups.items():
        if len(ks)<2: continue
        merged=set().union(*[st[k] for k in ks]);red={}
        for i,d,a in merged:
            if d==len(P[i][1]): red.setdefault(a,set()).add(i)
        conf=any(len(v)>1 for v in red.values());anyc|=conf
        steps.append(step({f'I{k}':show(k) for k in ks},'ממזגים את שני המצבים (אותו Core). מה מקבלים?',['ממזגים בלי קונפליקט','נוצר Reduce/Reduce conflict','נוצר Shift/Reduce conflict','אסור למזג, ה־Core שונה'],
          'נוצר Reduce/Reduce conflict' if conf else 'ממזגים בלי קונפליקט','אחרי איחוד ה־lookaheads בודקים אם לאותו אסימון יש שני Reduce.'))
    assert steps
    level(r,'steps',title,f'ל־LR(1) יש {len(st)} מצבים. ל־LALR(1) יהיו {len(groups)}. מזגו בזהירות.',steps=steps,lr1_states=len(st),lalr_states=len(groups),lalr_conflict=anyc)
lalr_level('מיזוג בטוח',"S' -> S; S -> C C; C -> c C; C -> d")
lalr_level('מיזוג מסוכן',"S' -> S; S -> a A d; S -> b B d; S -> a B e; S -> b A e; A -> c; B -> c")
# ===== floor 5
def scope_level(room,title,events):
    stack=[{}];steps=[];code=[];depth=0
    for e in events:
        k=e[0]
        show={'תוכנית':code+['  '*depth+'» '+(' '.join(e[1:]) if k!='enter' else '{ ...')],'Scope Stack (פנימי למעלה)':[', '.join(f'{n}:{t}' for n,t in s.items()) or '(ריק)' for s in stack[::-1]]}
        if k=='enter': stack.append({});code.append('  '*depth+'{');depth+=1;continue
        if k=='exit': stack.pop();depth-=1;code.append('  '*depth+'}');continue
        if k=='decl':
            _,n,t=e;dup=n in stack[-1]
            steps.append(step(show,f'הצהרה: {t} {n}. מה עושה המהדר?',['insert למתחם הנוכחי','שגיאת Double Declaration','מעדכן את ה־entry הקיים במתחם חיצוני'],'שגיאת Double Declaration' if dup else 'insert למתחם הנוכחי','הכפילות נבדקת רק במתחם הנוכחי; Shadowing מותר.'))
            if not dup: stack[-1][n]=t
            code.append('  '*depth+f'{t} {n};')
        else:
            n=e[1];found=next((s[n] for s in stack[::-1] if n in s),None)
            steps.append(step(show,f'lookup("{n}"): איזה טיפוס מוחזר?',['int','float','bool','Undeclared Identifier'],found or 'Undeclared Identifier','מחפשים מהמתחם הפנימי החוצה.'))
            code.append('  '*depth+f'use {n};')
    level(room,'steps',title,'נהלו את טבלת הסמלים.',steps=steps)
r='05-semantic-sdt.symbol-table-scopes'
scope_level(r,'כספת המתחמים',[('decl','x','int'),('decl','y','bool'),('enter',),('decl','x','float'),('use','x'),('use','y'),('exit',),('use','x')])
scope_level(r,'שמות כפולים',[('decl','a','int'),('enter',),('decl','a','float'),('enter',),('decl','b','bool'),('decl','b','int'),('use','a'),('exit',),('use','b'),('exit',),('use','a'),('use','c')])
def attr_level(room,title,expr,env):
    t=ast.parse(expr,mode='eval').body;steps=[];done=[];ty={'int':0,'float':1}
    def walk(n):
        if isinstance(n,ast.Name): return n.id,env[n.id]
        if isinstance(n,ast.Constant): k='float' if isinstance(n.value,float) else 'int';return str(n.value),k
        a,x=walk(n.left);b,y=walk(n.right);o={ast.Add:'+',ast.Mult:'*',ast.Sub:'-'}[type(n.op)];res='float' if 'float' in(x,y) else 'int'
        node=f'({a} {o} {b})'
        steps.append(step({'ביטוי':[expr],'טיפוסים':[f'{k}:{v}' for k,v in env.items()],'כבר חושב':done[:]},f'מהי התכונה הנוצרת type של {node}?',['int','float','Type Error'],res,f'הבנים הם {x} ו־{y}; int מורחב ל־float.'))
        done.append(f'{node} : {res}');return node,res
    walk(t);level(room,'steps',title,'הזרימו את התכונה type מהעלים אל השורש.',steps=steps)
r='05-semantic-sdt.attributes-sdt'
attr_level(r,'זרימה מלמטה','a * b + c',{'a':'int','b':'int','c':'float'});attr_level(r,'הרחבה','(a + 2) * (b - 1.5) + a',{'a':'int','b':'int'})
r='05-semantic-sdt.type-checking-subtyping'
router(r,'שער הטיפוסים','כללים: int מורחב ל־float; Dog יורש מ־Animal; תנאי חייב bool.',['חוקי','Type Error'],
 [('float f = 3','חוקי','Widening.'),('int i = 2.5','Type Error','אין Narrowing מרומז.'),('Animal a = new Dog()','חוקי','Upcast מרומז.'),('Dog d = new Animal()','Type Error','Animal אינו Dog.'),('if (x + 1) {}  // x:int','Type Error','התנאי אינו bool.'),('bool b = 3 < 4.0','חוקי','השוואה מחזירה bool.'),('(a + 1) = 5','Type Error','צד שמאל אינו L-value.'),('A[i] = A[i] + 1  // int[]','חוקי','תא במערך הוא L-value.')])
router(r,'שיוויון טיפוסים','Nominal: שמות קובעים. Structural: המבנה קובע. נתבו כל זוג.',['שקולים','לא שקולים'],
 [('struct{int a;} לעומת struct{int a;} (שמות שונים), Structural','שקולים','אותו מבנה.'),('struct{int a;} לעומת struct{int a;} (שמות שונים), Nominal','לא שקולים','שמות שונים.'),('int[3] לעומת int[4], Structural','לא שקולים','גודל שונה.'),('typedef T=int; T לעומת int, Nominal (alias)','שקולים','alias אינו טיפוס חדש.'),('struct{int a;float b;} לעומת struct{float b;int a;}, Structural','לא שקולים','סדר השדות שייך למבנה.')])
# ===== floor 6
def tac(expr):
    t=ast.parse(expr,mode='eval').body;code=[]
    def walk(n):
        if isinstance(n,ast.Name): return n.id
        if isinstance(n,ast.Constant): return str(n.value)
        a=walk(n.left);b=walk(n.right);o={ast.Add:'+',ast.Mult:'*',ast.Sub:'-'}[type(n.op)];v=f't{len(code)+1}';code.append(f'{v} = {a} {o} {b}');return v
    res=walk(t);return code,res
def tac_level(room,title,expr,target='x'):
    code,res=tac(expr);code=code+[f'{target} = {res}'];steps=[]
    for i,l in enumerate(code):
        d=[c for c in code if c!=l][:2]+[l.replace('+','*') if '+' in l else l.replace('*','+') if '*' in l else l+' + 1']
        steps.append(step({'מקור':[f'{target} = {expr}'],'קוד שנפלט':code[:i]},'איזו הוראה נפלטת עכשיו?',d,l,'אופרטור אחד לכל הוראה, לפי סדר החישוב בעץ.'))
    level(room,'steps',title,'פלטו 3AC.',steps=steps)
r='06-ir-codegen.three-address-control'
tac_level(r,'מפעל ההוראות','a + b * c');tac_level(r,'שתי מכפלות','b * b - 4 * a * c','d')
r='06-ir-codegen.short-circuit-backpatching'
def bp(title,src,code): slots(r,title,'מלאו את יעדי הקפיצה. אסור לחשב מה שלא צריך.',{'תנאי':[src],'יעדים':['Ltrue: then','Lfalse: else']},code,'ב־&& שקר יוצא מיד; ב־|| אמת יוצאת מיד; ! מחליף בין היעדים.')
J=['Ltrue','Lfalse','L2','L3']
bp('קצר חשמלי','a && b',[('L1: if a goto',J,'L2','אם a אמת צריך לבדוק את b.'),('    goto',J,'Lfalse','a שקר ולכן הכל שקר.'),('L2: if b goto',J,'Ltrue','שניהם אמת.'),('    goto',J,'Lfalse','b שקר.')])
bp('שלושה שומרים','a && b || !c',[('L1: if a goto',J,'L2','בודקים את b.'),('    goto',J,'L3','הצד השמאלי של || נכשל; מנסים את !c.'),('L2: if b goto',J,'Ltrue','a && b אמת.'),('    goto',J,'L3','עוברים לצד הימני.'),('L3: if c goto',J,'Lfalse','!c שקר.'),('    goto',J,'Ltrue','c שקר ולכן !c אמת.')])
r='06-ir-codegen.llvm-ir-terminators'
slots(r,'בלוקים בלי סוף','כל Basic Block ב־LLVM חייב להסתיים ב־Terminator אחד.',{'משימה':['if (x<0) r=0 else r=x; return r']},
 ['entry:','  %c = icmp slt i32 %x, 0',('  ',['br i1 %c, label %neg, label %pos','br label %neg','%r = add i32 0, 0'],'br i1 %c, label %neg, label %pos','קפיצה מותנית.'),'neg:',('  ',['br label %end','ret i32 %x','(fall through)'],'br label %end','אין fall-through.'),'pos:',('  ',['br label %end','br label %neg','(fall through)'],'br label %end','גם כאן קפיצה מפורשת.'),'end:','  %r = phi i32 [0, %neg], [%x, %pos]',('  ',['ret i32 %r','br label %entry','ret i32 0'],'ret i32 %r','מחזירים את ה־phi.')],'אין נפילה לבלוק הבא.')
slots(r,'SSA ב־LLVM','לכל שם מותרת הגדרה אחת.',{'משימה':['y = x + 1; y = y * 2; return y']},
 [('%y1 = ',['add i32 %x, 1','add i32 %y1, 1','mul i32 %x, 2'],'add i32 %x, 1','הגרסה הראשונה.'),('',['%y2 = mul i32 %y1, 2','%y1 = mul i32 %y1, 2','%y2 = mul i32 %x, 2'],'%y2 = mul i32 %y1, 2','השמה חדשה מקבלת שם חדש.'),('ret i32 ',['%y2','%y1','%x'],'%y2','הגרסה האחרונה.')],'SSA: הגדרה יחידה לכל שם.')
# ===== floor 7
r='07-runtime-env.activation-records-offsets'
def frame(title,params,locs,static):
    cells={'saved_fp':['0'],'ret_addr':['4']}
    for i,p in enumerate(params): cells[p]=[str(8+4*i)]
    for i,l in enumerate((['static_link'] if static else [])+locs): cells[l]=[str(-4*(i+1))]
    rows=list(cells);rng.shuffle(rows)
    table(r,title,'הציבו כל שדה ב־Offset שלו ביחס ל־FP.',{'מוסכמה':['word = 4, stack grows down, saved_fp at FP+0','params: '+', '.join(params),'locals: '+', '.join(locs)]+(['static_link is the first word below FP'] if static else [])},['offset'],rows,
      {k:{'offset':cells[k]} for k in rows},[str(x) for x in range(-16,20,4)],'מעל FP: כתובת החזרה והפרמטרים. מתחת: המקומיים.')
frame('בנאי המסגרות',['a','b'],['x'],False);frame('עם Static Link',['a','b','c'],['x','y'],True)
r='07-runtime-env.links-and-display'
def links(title,procs,calls):
    """procs: name->(depth,parent). calls: list of (caller,callee)"""
    frames=[('main','—','—')];steps=[];cur=0
    for caller,callee in calls:
        cur=max(i for i,f in enumerate(frames) if f[0]==caller);frames=frames[:cur+1]
        parent=procs[callee][1];al=max(i for i,f in enumerate(frames) if f[0]==parent)
        show={'קינון':[ '  '*d+n+(f' (בתוך {p})' if p else '') for n,(d,p) in procs.items()],'מחסנית (למעלה החדשה)':[f'#{i} {n}  access→{a}' for i,(n,_,a) in enumerate(frames)][::-1]}
        opts=[f'#{i} {f[0]}' for i,f in enumerate(frames)]
        if len(opts)>1: steps.append(step(show,f'{caller} קורא ל־{callee}. לאיזו מסגרת יצביע ה־Access Link?',opts,f'#{al} {frames[al][0]}',f'Access Link מצביע למסגרת של ההורה הלקסיקלי ({parent}), ולא בהכרח לקורא.'))
        frames.append((callee,f'#{cur}',f'#{al}'))
    level(r,'steps',title,'חברו Access Links.',steps=steps)
P1={'main':(0,None),'P':(1,'main'),'Q':(2,'P'),'S':(3,'Q'),'R':(2,'P')}
links('מטפס הקישורים',P1,[('main','P'),('P','Q'),('Q','S'),('S','R')])
links('רקורסיה',{'main':(0,None),'A':(1,'main'),'B':(2,'A'),'C':(3,'B'),'D':(2,'A')},[('main','A'),('A','D'),('D','B'),('B','C'),('C','B'),('B','C'),('C','A')])
def reach(roots,edges):
    seen=set(roots);w=list(roots)
    while w:
        x=w.pop()
        for a,b in edges:
            if a==x and b not in seen: seen.add(b);w.append(b)
    return seen
def rc_free(nodes,roots,edges):
    alive=set(nodes)
    while True:
        dead={n for n in alive if n not in roots and not any(a in alive and b==n for a,b in edges)}
        if not dead: return set(nodes)-alive
        alive-=dead
def gc_level(room,title,nodes,roots,edges):
    sh={'Roots':list(roots),'הפניות':[f'{a} -> {b}' for a,b in edges]};g={'nodes':nodes,'edges':edges,'roots':list(roots)}
    free=rc_free(nodes,set(roots),edges);mark=reach(roots,edges)
    steps=[step(sh,'Mark: סמנו את כל האובייקטים הנגישים.',nodes,S(mark),'עוקבים אחרי ההפניות מה־Roots.',True),
           step(sh,'Sweep: ירו על כל מה שישוחרר.',nodes,S(set(nodes)-mark),'כל מה שלא סומן.',True),
           step(sh,'ואילו Reference Counting היה משחרר?',nodes,S(free),'RC משחרר רק מונה 0 (כולל בשרשרת); מעגלים נשארים.',True)]
    level(room,'steps',title,'נקו את ה־Heap.',steps=steps,graph=g)
gc_level('07-runtime-env.heap-and-gc','צייד הזבל',list('ABCDE'),['A'],[('A','B'),('C','B'),('D','E'),('E','D')])
gc_level('07-runtime-env.heap-and-gc','מעגלים בחושך',list('ABCDEFG'),['A','F'],[('A','B'),('B','C'),('C','B'),('D','E'),('E','D'),('E','C'),('F','G'),('G','A')])
# ===== floor 8
def leaders_of(code):
    lab={i+1 for i in range(len(code))};L={1}
    for i,l in enumerate(code,1):
        m=re.search(r'goto (\d+)',l)
        if m:
            L.add(int(m.group(1)))
            if i<len(code): L.add(i+1)
    return S(L)
def leaders(room,title,code):
    lines=[f'{i}: {l}' for i,l in enumerate(code,1)];L=leaders_of(code);starts=L+[len(code)+1];blocks=[(f'B{k+1}',starts[k],starts[k+1]-1) for k in range(len(L))]
    E=[]
    for n,(b,a,z) in enumerate(blocks):
        m=re.search(r'goto (\d+)',code[z-1])
        if m: E.append((b,next(x for x,s,e in blocks if s==int(m.group(1)))))
        if (not m or code[z-1].startswith('if')) and n+1<len(blocks): E.append((b,blocks[n+1][0]))
    names=[b for b,_,_ in blocks];sh={'קוד':lines}
    steps=[step(sh,'סמנו את כל ה־Leaders.',[str(i) for i in range(1,len(code)+1)],[str(x) for x in L],'שורה ראשונה, יעדי קפיצה, ושורה שאחרי קפיצה.',True)]
    for b,a,z in blocks:
        succ=[y for x,y in E if x==b]
        steps.append(step({'קוד':lines,'בלוקים':[f'{x}: {s}-{e}' for x,s,e in blocks]},f'לאילו בלוקים יוצאות קשתות מ־{b}?',names,succ,'יעד הקפיצה, ובקפיצה מותנית או בלי קפיצה גם הבלוק הבא.',True))
    level(room,'steps',title,'חתכו לבלוקים וחברו CFG.',steps=steps,blocks=blocks,cfg_edges=E)
r='08-basic-blocks.leaders-cfg-dag'
leaders(r,'חותך הבלוקים',['i = 0','if i >= n goto 6','s = s + i','i = i + 1','goto 2','print s'])
leaders(r,'לולאות מקוננות',['i = 0','j = 0','t = i * j','j = j + 1','if j < n goto 3','i = i + 1','if i < n goto 2','if s > 0 goto 10','s = 0','print s'])
r='08-basic-blocks.next-use-graph-coloring'
def nextuse(title,code,lo):
    parsed=[]
    for l in code:
        d,e=l.split(' = ');parsed.append((d,[v for v in re.findall(r'[a-z]\w*',e)]))
    after,info,_=liveness(parsed,lo);rows=[];cells={}
    for k,(d,u) in enumerate(parsed):
        for v in dict.fromkeys([d]+u):
            key=f'שורה {k+1}: {v}';rows.append(key);x=info[k][v];cells[key]={'status':['live' if x['live'] else 'dead'],'next_use':[f"L{x['next']}" if x['next'] else 'none']}
    table(r,title,'סרקו מלמטה למעלה ומלאו Next-Use.',{'קוד':[f'{i}: {l}' for i,l in enumerate(code,1)],'חי ביציאה':S(lo)},['status','next_use'],rows,cells,['live','dead','none']+[f'L{i}' for i in range(1,len(code)+1)],'בכל שורה רושמים את המצב שאחריה, ואז מעדכנים: הגדרה הורגת, שימוש מחיה.')
    return parsed
def color(title,code,lo):
    p=[(l.split(' = ')[0],re.findall(r'[a-z]\w*',l.split(' = ')[1])) for l in code]
    E=interference(p,lo);nodes=S({v for d,u in p for v in [d]+u});k,m=chromatic(nodes,E)
    level(r,'color',title,f'צבעו את הגרף ב־{k} רגיסטרים. שכנים לא חולקים צבע. כל צביעה חוקית מתקבלת.',code=code,live_out=S(lo),nodes=nodes,edges=E,k=k,example_solution=m)
nextuse('לאחור בזמן',['t1 = a - b','t2 = a - c','t3 = t1 + t2','d = t3 + t2'],{'d'})
color('שוד הרגיסטרים',['t1 = a - b','t2 = a - c','t3 = t1 + t2','d = t3 + t2'],{'d'})
color('לחץ רגיסטרים',['a = x + 1','b = a + x','c = a + b','d = c + x','e = d + b'],{'e','x'})
r='08-basic-blocks.ia32-peephole'
def surgery(room,title,orig,choices,env,why):
    final=[a for _,_,a,_ in choices if a!='(מחק)']
    assert run(orig,env)==run(final,env),(title,run(orig,env),run(final,env))
    slots(room,title,'שפרו את הקוד בלי לשנות את הפלט. בחרו לכל שורה: להשאיר, להחליף או למחוק.',{'קוד מקורי':orig,'בדיקה':[f'{k}={v}' for k,v in env.items()]},
      [(o+'   ⇒ ',list(dict.fromkeys(opts)),a,w) for o,opts,a,w in choices],why)
surgery(r,'ניתוח חור־מנעול',['a = b + 0','c = a * 2','d = c','c = d','print c'],
 [('a = b + 0',['a = b','(מחק)','a = 0'],'a = b','x+0 = x.'),('c = a * 2',['c = a + a','(מחק)','c = a'],'c = a + a','Strength Reduction.'),('d = c',['d = c','(מחק)','d = a'],'d = c','כאן משאירים; השורה הבאה היא המיותרת.'),('c = d',['(מחק)','c = d * 2','c = a'],'(מחק)','c כבר שווה ל־d.'),('print c',['print c','(מחק)'],'print c','הפלט חייב להישאר.')],{'b':5},'Peephole בוחן חלון קטן של הוראות.')
surgery(r,'קוד מת',['x = y * 1','t = x * x','x = 4','print x','goto L','print t','L: print y'],
 [('x = y * 1',['x = y','(מחק)','x = 1'],'(מחק)','x נדרס לפני שימוש, אבל t תלוי בו ו־t עצמו מת.'),('t = x * x',['(מחק)','t = x + x'],'(מחק)','t נקרא רק בקוד בלתי נגיש.'),('x = 4',['x = 4','(מחק)'],'x = 4','x מודפס.'),('print x',['print x','(מחק)'],'print x','פלט.'),('goto L',['(מחק)','goto L'],'(מחק)','אחרי מחיקת הקוד הבלתי נגיש הקפיצה מיותרת.'),('print t',['(מחק)','print t'],'(מחק)','Unreachable.'),('L: print y',['print y','(מחק)'],'print y','פלט.')],{'y':7},'Dead Code ו־Unreachable Code.')
# ===== floor 9
def df(title,blocks,edges,gen,kill,direction,meet,uni,expl,desc):
    IN,OUT=dataflow(blocks,edges,gen,kill,direction,meet,uni)
    table('09-global-opt.dataflow-fixpoint',title,'מצאו את IN ו־OUT ב־Fixpoint.',{'ניתוח':desc,'CFG':[f'{a} -> {b}' for a,b in edges],'gen':[f'{b}: {S(gen.get(b,set()))}' for b in blocks],'kill':[f'{b}: {S(kill.get(b,set()))}' for b in blocks]},['IN','OUT'],blocks,
      {b:{'IN':S(IN[b]),'OUT':S(OUT[b])} for b in blocks},S(uni),expl)
B4=['B1','B2','B3','B4'];D=[('B1','B2'),('B1','B3'),('B2','B4'),('B3','B4')]
df('צינורות Reaching Definitions',B4,D+[('B4','B2')],{'B1':{'d1'},'B2':{'d2'},'B3':{'d3'},'B4':{'d4'}},{'B2':{'d1'},'B4':{'d3'}},'fwd','or',{'d1','d2','d3','d4'},'IN הוא איחוד ה־OUT של הקודמים; OUT = gen ∪ (IN − kill).',['Reaching Definitions, forward, union'])
df('Liveness לאחור',B4,D,{'B1':{'n'},'B2':{'a'},'B3':{'b'},'B4':{'x'}},{'B1':{'a','b'},'B2':{'x'},'B3':{'x'},'B4':{'y'}},'bwd','or',{'a','b','n','x','y'},'OUT הוא איחוד ה־IN של העוקבים; IN = use ∪ (OUT − def).',['Live Variables, backward, union; gen=use, kill=def'])
r='09-global-opt.ssa-and-cse'
slots(r,'כור ה־SSA','תנו לכל הגדרה גרסה והניחו Φ בצומת המיזוג.',{'מקור':['x = 1','if c: x = x + 1','else: x = 5','y = x']},
 [('',['x1 = 1','x = 1','x2 = 1'],'x1 = 1','הגדרה ראשונה.'),('if c: ',['x2 = x1 + 1','x1 = x1 + 1','x2 = x2 + 1'],'x2 = x1 + 1','קורא x1 ומגדיר x2.'),('else: ',['x3 = 5','x2 = 5','x1 = 5'],'x3 = 5','שם חדש בענף השני.'),('',['x4 = Φ(x2, x3)','x4 = Φ(x1, x2)','x4 = x2 + x3'],'x4 = Φ(x2, x3)','Φ בוחר לפי הענף שממנו הגענו.'),('',['y1 = x4','y1 = x3','y1 = x1'],'y1 = x4','משתמשים בתוצאת ה־Φ.')],'בכל SSA לכל שם הגדרה אחת.')
surgery(r,'חיסול ביטויים כפולים',['t1 = a + b','x = t1 * 2','t2 = a + b','a = 1','t3 = a + b','print x','print t2','print t3'],
 [('t1 = a + b',['t1 = a + b','(מחק)'],'t1 = a + b','חישוב ראשון.'),('x = t1 * 2',['x = t1 * 2','(מחק)'],'x = t1 * 2','בשימוש.'),('t2 = a + b',['t2 = t1','t2 = a + b','(מחק)'],'t2 = t1','a ו־b לא השתנו.'),('a = 1',['a = 1','(מחק)'],'a = 1','משפיע על t3.'),('t3 = a + b',['t3 = a + b','t3 = t1'],'t3 = a + b','a השתנה, ולכן הביטוי כבר לא זמין.'),('print x',['print x','(מחק)'],'print x','פלט.'),('print t2',['print t2','(מחק)'],'print t2','פלט.'),('print t3',['print t3','(מחק)'],'print t3','פלט.')],{'a':2,'b':3},'CSE מותר רק כשהביטוי Available.')
r='09-global-opt.dominators-licm-loops'
def dom(title,blocks,edges):
    IN,OUT=dataflow(blocks,edges,{b:{b} for b in blocks},{},'fwd','and',blocks)
    table(r,title,'אילו בלוקים שולטים בכל בלוק?',{'CFG':[f'{a} -> {b}' for a,b in edges],'כניסה':[blocks[0]]},['dominators'],blocks,{b:{'dominators':S(OUT[b])} for b in blocks},blocks,'D(n) = {n} ∪ חיתוך D של כל הקודמים.')
dom('מגדל השליטה',['B1','B2','B3','B4','B5'],[('B1','B2'),('B2','B3'),('B2','B4'),('B3','B5'),('B4','B5'),('B5','B2')])
slots(r,'מעלית הלולאה (LICM)','אילו שורות מותר להרים אל מחוץ ללולאה? הלולאה רצה לפחות פעם אחת.',{'קוד':['do {','  t = n * 4','  a[i] = t + i','  u = i * 2','  i = i + 1','} while (i < n)']},
 [(l+'  ⇒ ',['להרים','להשאיר'],a,w) for l,a,w in [('t = n * 4','להרים','n לא משתנה בלולאה.'),('a[i] = t + i','להשאיר','תלוי ב־i.'),('u = i * 2','להשאיר','תלוי ב־i.'),('i = i + 1','להשאיר','משתנה האינדוקציה.')]],'Loop-Invariant: כל האופרנדים קבועים בלולאה.')
# ===== floor 10
r='10-memory-oop.manual-and-gc'
gc_level(r,'כספת הזיכרון',list('ABCDEF'),['A','D'],[('A','B'),('B','A'),('C','D'),('D','E'),('F','F')])
level(r,'steps','מקצה הבלוקים','First Fit: מצאו בלוק, פצלו ואחדו.',steps=[
 step({'Heap':['[0: 16 free]','[16: 8 used]','[24: 32 free]','[56: 8 used]']},'malloc(12), בלי כותרות. באיזה בלוק ייבחר First Fit?',['0','24','16','56'],'0','הראשון הפנוי שמספיק.'),
 step({'Heap':['[0: 12 used]','[12: 4 free]','[16: 8 used]','[24: 32 free]','[56: 8 used]']},'malloc(20). באיזו כתובת יתחיל הבלוק?',['12','24','0','56'],'24','הבלוק בן 4 קטן מדי.'),
 step({'Heap':['[0: 12 used]','[12: 4 free]','[16: 8 used]  ← free','[24: 20 used]','[44: 12 free]']},'free על הבלוק בכתובת 16. מה נוצר אחרי Coalescing?',['free בגודל 12 מכתובת 12','free בגודל 8 מכתובת 16','free בגודל 24 מכתובת 12','free בגודל 32 מכתובת 24'],'free בגודל 12 מכתובת 12','מתאחדים רק עם שכן פנוי: 4+8. הבלוק ב־24 תפוס.')])
r='10-memory-oop.objects-and-dispatch'
def vt(title,classes):
    tables={}
    for c,(par,ms) in classes.items():
        t=list(tables.get(par,[]))
        for m in ms:
            for i,e in enumerate(t):
                if e.split('.')[1]==m: t[i]=f'{c}.{m}';break
            else: t.append(f'{c}.{m}')
        tables[c]=t
    n=max(map(len,tables.values()));cols=[f'[{i}]' for i in range(n)]
    table(r,title,'בנו Dispatch Vector לכל מחלקה.',{'מחלקות':[f"class {c}{' extends '+p if p else ''} {{ {'; '.join(m+'()' for m in ms)} }}" for c,(p,ms) in classes.items()]},cols,list(classes),
      {c:{f'[{i}]':[tables[c][i]] if i<len(tables[c]) else [] for i in range(n)} for c in classes},S({e for t in tables.values() for e in t}),'דריסה שומרת אינדקס; מתודה חדשה מתווספת בסוף.')
vt('לוח החיווט',{'Foo':(None,['rise','shine']),'Bar':('Foo',['rise','twinkle'])});vt('שלושה דורות',{'A':(None,['f','g']),'B':('A',['g','h']),'C':('B',['f','k'])})
r='10-memory-oop.oop-generics-exceptions'
def unwind(title,chain,catches,thrown):
    steps=[];st=list(chain)
    for fn in chain[::-1]:
        h=catches.get(fn)==thrown
        steps.append(step({'מחסנית (למעלה הזורקת)':st[::-1],'handlers':[f'{k}: catch {v}' for k,v in catches.items()],'נזרק':[thrown]},f'בודקים את {fn}. מה עושים?',['לפרוק את ה־Frame ולהמשיך','לעבור ל־Handler כאן','לסיים את התוכנית'],'לעבור ל־Handler כאן' if h else 'לפרוק את ה־Frame ולהמשיך','מחפשים לפי ה־pc בטבלה של כל Frame, מהפנימי החוצה.'))
        if h: break
        st.pop()
    level(r,'steps',title,'תפסו את ה־Exception.',steps=steps)
unwind('מפוצץ המסגרות',['main','load','parse','read'],{'main':'IOError'},'IOError');unwind('Handler לא מתאים',['main','a','b','c','d'],{'a':'IOError','c':'NullError','main':'NullError'},'IOError')

# ================= output =================
def walk(o,pre):
    if isinstance(o,dict):
        if str(o.get('id','')).startswith(pre): yield o; return
        for v in o.values(): yield from walk(v,pre)
    elif isinstance(o,list):
        for v in o: yield from walk(v,pre)
packs=[json.load(open(f,encoding='utf-8')) for f in sorted(glob.glob(R+'/curriculum/packs/lesson_pack_*.json')) if 'topdown' not in f]
FLOOR_NAMES={'00-intro':'לובי','01-lexical':'מחלקת המיון','02-recursive-descent':'הספרייה הרקורסיבית','03-ll-parsing':'חדר הבקרה','04-lr-parsing':'בית היציקה','05-semantic-sdt':'לשכת הרישום','06-ir-codegen':'מפעל ההוראות','07-runtime-env':'חדר המכונות','08-basic-blocks':'מעבדת הרגיסטרים','09-global-opt':'מגדל הניתוח','10-memory-oop':'הכספת'}
floors=[];rooms_by={}
for fi,p in enumerate(packs):
    rs=[]
    for m in p['subtopic_modules']:
        sid=m['subtopic_id'];lv=sorted([v for v in LV.values() if v['room']==sid],key=lambda v:v['difficulty'])
        assert len(lv)>=2,sid
        chs=[c for c in m['challenges']]
        riddle=[c['id'] for c in chs if c['grading']['engine']=='choice_exact' and c['tier'] in('trap','exam_level','edge_case')][:3]
        assert riddle,sid
        room={'room_id':sid,'title_he':sid.split('.')[-1].replace('-',' '),'enter_requires':m['unlock_requires'],
              'stations':{'learn':[t['id'] for t in m['teaching_module']],'tasks':[v['id'] for v in lv],'door_riddle':riddle,'workshop':[c['id'] for c in chs]},
              'door_rule':{'all_tasks_cleared':True,'riddle_min_correct':max(1,len(riddle)-1) if riddle else 0}}
        rs.append(room);rooms_by[sid]=room
    floors.append({'floor':fi,'topic_id':p['topic_id'],'title_he':p['title_he'],'title_en':p['title_en'],'place_he':FLOOR_NAMES[p['topic_id']],
       'zone_id':p['intro_scene_3d']['zone_id'],'ambient_theme':p['intro_scene_3d']['ambient_theme'],'narrative_he':p['intro_scene_3d']['narrative_he'],
       'rooms':rs,'guardian':{'challenge_ids':[c['id'] for c in p['topic_exam_simulation']],'pass_rule':'all'},'elevator_unlocks_after':'guardian'})
# exam floor
choice=[(p['topic_id'],c) for p in packs for m in p['subtopic_modules'] for c in m['challenges'] if c['grading']['engine']=='choice_exact']
speed=[c['id'] for t,c in choice if c['tier'] in('trap','exam_level')]
rng2=random.Random(7);rng2.shuffle(speed)
final_levels=[max((v for v in LV.values() if v['room'].startswith(p['topic_id'])),key=lambda v:(v['difficulty'],v['id']))['id'] for p in packs]
exam={'floor':len(packs),'title_he':'הפנטהאוז: אולם המבחנים','place_he':'אולם המבחנים',
 'requires':'all_floor_guardians_cleared',
 'wings':[{'id':'wing.speed','title_he':'ריצת מהירות','kind':'timed_quiz','pool':speed,'draw':20,'minutes':30,'hints':False,'note_he':'שאלות מלכודת ורמת מבחן, מעורבבות מכל הקומות.'},
  {'id':'wing.rematch','title_he':'הזקיפים חוזרים','kind':'timed_levels','level_ids':final_levels,'minutes':60,'hints':False,'note_he':'השלב הקשה ביותר של כל קומה, בלי רמזים.'},
  {'id':'wing.final','title_he':'המבחן הגדול','kind':'mock_exam','parts':['wing.speed','wing.rematch'],'weights':{'wing.speed':0.4,'wing.rematch':0.6},'pass_percent':70,'note_he':'ציון משוקלל ודוח נושאים חלשים; כל נושא חלש שולח חזרה לחדר הרלוונטי.'}],
 'exam_sources':['CompFall26B_0.pdf','CompEnFall26B_0.pdf','Term A - form 0.pdf'],'weak_topic_report':True}
os.makedirs(R+'/game',exist_ok=True)
json.dump({'schema':'game-building/1','floors':floors,'exam_floor':exam},open(R+'/game/building.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
json.dump({'schema':'game-levels/1','renderers':sorted({v['renderer'] for v in LV.values()}),'levels':list(LV.values())},open(R+'/game/levels.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
print(len(LV),'levels',len(floors),'floors')
