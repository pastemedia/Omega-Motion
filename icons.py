import json,pathlib
icons={}
for name in "folders package share step-back play step-forward maximize library sliders-horizontal pause film type sparkles music plus upload undo-2 redo-2 scissors trash-2 copy magnet volume-2 volume-x layers captions download camera mic x diamond circle-help zoom-in image audio-lines folder-open chevron-right wand-sparkles chart-no-axes-column save".split():
 s=pathlib.Path('/tmp/sdk/node_modules/lucide-static/icons/'+name+'.svg').read_text()
 icons[name]=s[s.index('<svg'):]
pathlib.Path('web/icons.js').write_text("const symbols="+json.dumps(icons)+";function icon(name){return symbols[name]||''}")
