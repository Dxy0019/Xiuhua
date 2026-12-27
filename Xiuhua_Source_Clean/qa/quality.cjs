// Static contracts for the full edition. No database or browser required.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const root = path.resolve(__dirname, '..')
const web = path.join(root, 'src/main/webapp')
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const readLF = name => fs.readFileSync(name, 'utf8').replace(/\r\n?/g, '\n')

function files(dir, prefix = '') {
  return fs.readdirSync(dir, {withFileTypes:true}).flatMap(entry => {
    const name = prefix + entry.name
    if (entry.isDirectory()) return files(path.join(dir, entry.name), name + '/')
    return entry.isFile() ? [name] : []
  })
}

function migrations() {
  const dir = path.join(root, 'db/migrations')
  const names = files(dir).filter(name => /\.sql$/i.test(name)).sort()
  assert(names.length, 'No SQL migrations')
  const expected = readLF(path.join(__dirname, 'migrations.sha256')).trimEnd().split('\n')
  const current = names.map(name => sha256(readLF(path.join(dir, name))) + '  ' + name)
  assert.deepEqual(current, expected, 'Migration set changed. Keep applied SQL immutable and register new migrations in qa/migrations.sha256.')
  return names.length
}

const image = /\.(?:png|jpe?g|gif|webp|svg|ico|avif)$/i
const resource = /\.(?:m?js|css)$/i
const retired = /(?:^|\/)(?:jspmh50w9|My97DatePicker|ueditor|layui|elementui)(?:\/|$)|^resources\/css\/(?:blue|green|yellow|orange)\/|^front\/showcase-business\.html$/i
const redirectOnly = /^(?:front\/pages\/(?:cart\/list|orders\/(?:add|center|list|detail|register))|jsp\/modules\/orders\/(?:list|add-or-update))\.jsp$/
function assets() {
  const names = new Set(files(web).filter(name => !name.startsWith('upload/')))
  const seen = new Map(), referenced = new Set(), pages = new Map()
  for (const name of names) {
    assert(!retired.test(name), 'Retired resource: ' + name)
    const file = path.join(web, name)
    if (image.test(name)) {
      const digest = sha256(fs.readFileSync(file))
      assert(!seen.has(digest), 'Duplicate images: ' + seen.get(digest) + ' and ' + name)
      seen.set(digest, name)
    }
    if (!/\.(?:jspf?|html?|css|m?js)$/i.test(name) || name === 'front/js/vue.js') continue
    const code = fs.readFileSync(file, 'utf8')
    assert(!/\/jspmh50w9(?:\/|\b)|[?&]view=menu-admin(?:-v\d+)?\b|\/showcase-business\.html/i.test(code), 'Retired URL in ' + name)
    if (redirectOnly.test(name)) {
      assert(/response\.(?:setStatus\(303\)|sendRedirect\()/.test(code) && !/<(?:html|script|form|body)\b/i.test(code),
        'Legacy entry must only redirect: ' + name)
    }
    pages.set(name, code)
  }

  // Resolve only literal references. User uploads, template expressions and URLs returned by APIs
  // are not static files. An unreferenced filename alone is never sufficient evidence for deletion.
  function check(raw, base, source, include = false) {
    const value = raw.trim().replace(/^\$\{pageContext\.request\.contextPath\}|^<%=\s*request\.getContextPath\(\)\s*%>/, '').split(/[?#]/)[0]
    if (!value || /^(?:[a-z][\w+.-]*:|\/\/)/i.test(value) || /[{}<>]/.test(value)) return
    if (!include && !image.test(value) && !resource.test(value)) return
    const file = value.startsWith('/') ? path.posix.normalize(value.replace(/^\/(?:xiuhua\/)?/, ''))
      : path.posix.join(path.posix.dirname(base), value)
    if (file.startsWith('upload/')) return
    assert(names.has(file), source + ' points to missing file ' + file)
    referenced.add(file)
    return file
  }

  function markup(name, document, stack = new Set()) {
    assert(!stack.has(name), 'Circular JSP include: ' + name)
    stack.add(name)
    const code = pages.get(name).replace(/<!--[\s\S]*?-->|<%--[\s\S]*?--%>/g, '')
    for (const match of code.matchAll(/<%@\s*include\s+file\s*=\s*["']([^"']+)["']/gi)) {
      const file = check(match[1], name, name, true)
      if (file && pages.has(file)) markup(file, document, stack)
    }
    for (const match of code.matchAll(/\b(?:href|src|poster)\s*=\s*["']([^"']+)["']/gi)) check(match[1], document, name)
    stack.delete(name)
  }
  for (const [name, code] of pages) {
    if (/\.(?:html?|jsp)$/i.test(name)) markup(name, name)
    if (/\.css$/i.test(name)) {
      const css = code.replace(/\/\*[\s\S]*?\*\//g, '')
      for (const match of css.matchAll(/(?:url\(\s*["']?|@import\s+["'])([^"')\s]+)/gi)) check(match[1], name, name)
    }
    if (/\.m?js$/i.test(name)) {
      for (const match of code.matchAll(/new URL\(\s*["']([^"']+)["']\s*,\s*(appRoot|root|import\.meta\.url)\s*\)/g)) {
        check(match[1], match[2] === 'import.meta.url' ? name : 'index.jsp', name)
      }
    }
  }
  return {images:seen.size, references:referenced.size}
}

module.exports = () => {
  const count = migrations()
  const {images, references} = assets()
  console.log('PASS quality: ' + count + ' SQL checksums, ' + references + ' static targets, ' + images + ' unique images and legacy entry guards')
}
if (require.main === module) module.exports()
