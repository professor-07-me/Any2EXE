import zipfile, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fixtures'))
def make(name, files):
    with zipfile.ZipFile(name + '.zip', 'w') as z:
        for f, c in files.items(): z.writestr(f, c)
make('html', {'site/index.html': '<h1>hi</h1>', 'site/css/a.css': 'h1{}', 'site/docs/index.html': 'x'})
make('react', {'package.json': '{"name":"r","scripts":{"build":"vite build"},"dependencies":{"react":"19"}}', 'index.html': 'x'})
make('multi', {'a/index.html': 'x', 'b/index.html': 'x'})
make('slip', {'../evil.txt': 'x'})
make('winslip', {'..\\..\\evil.txt': 'x'})
make('winmixed', {'site/..\\..\\evil.txt': 'x'})
make('windrive', {'C:\\evil.txt': 'x'})
make('winunc', {'\\\\host\\share\\evil.txt': 'x'})
make('winreserved', {'site/CON .txt': 'x'})
make('dupe', {'A.txt': '1', 'a.txt': '2'})
link = zipfile.ZipInfo('link'); link.external_attr = 0o120777 << 16
with zipfile.ZipFile('symlink.zip', 'w') as z: z.writestr(link, '/etc/passwd')
open('broken.zip', 'w').write('not a zip')
make('site', {'index.html': '<link rel="stylesheet" href="css/a.css"><h1 id="o">no js</h1><img src="img/dot.svg"><a href="pages/two.html">two</a><script type="module" src="js/a.js"></script>',
  'img/dot.svg': '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><circle cx="4" cy="4" r="4"/></svg>',
  'css/a.css': 'h1{color:rgb(1, 2, 3)}', 'js/a.js': 'const d=await (await fetch("../data.json")).json();document.querySelector("#o").textContent=d.msg',
  'data.json': '{"msg":"loaded"}', 'pages/two.html': '<h1>second</h1>'})
