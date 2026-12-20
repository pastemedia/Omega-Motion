import zipfile,pathlib,sys
verify=len(sys.argv)>1
path='dist/OmegaMotion-debug.apk' if verify else 'build/unsigned.apk'
with zipfile.ZipFile(path,'r' if verify else 'a') as z:
 for f in pathlib.Path('web').rglob('*'):
  if not f.is_file(): continue
  name='assets/'+str(f.relative_to('web'))
  if verify: assert z.read(name)==f.read_bytes(),f
  else:z.write(f,name,zipfile.ZIP_STORED if f.suffix=='.gz' else zipfile.ZIP_DEFLATED)
print('Verified packaged assets' if verify else 'Packaged assets')
