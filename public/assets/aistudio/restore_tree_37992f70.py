#!/usr/bin/env python3
"""Run in the folder that holds the flat files. Rebuilds the original tree in ./compiler-quest/ ('__' in a name = '/')."""
import os,shutil
out='compiler-quest'
for f in os.listdir('.'):
    if f in('restore_tree.py','00_FILE_TREE.md') or not os.path.isfile(f) or '__' not in f and not f.endswith(('.json','.md','.ts','.pdf','.py')): continue
    dst=os.path.join(out,*f.split('__'))
    os.makedirs(os.path.dirname(dst),exist_ok=True);shutil.copy(f,dst)
print('done ->',out)
