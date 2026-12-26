'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { execFileSync } = require('node:child_process')
const assert = require('node:assert/strict')
const root = path.join(__dirname,'..')
const target = 'xiuhua-phase1:qa'
const pom = fs.readFileSync(path.join(root,'pom.xml'))

function docker(args,input) {
  return execFileSync('docker',args,{
    input,encoding:'utf8',timeout:120000,maxBuffer:16*1024*1024,windowsHide:true
  }).trimEnd()
}
function scan() {
  const image = docker(['image','inspect','--format','{{.Id}}',target])
  assert.match(image,/^sha256:[0-9a-f]{64}$/)
  // Never run the application or attach existing containers, volumes or host folders.
  const source = fs.readFileSync(path.join(__dirname,'JarInventory.java'))
  const evidence = docker(['run','--rm','--pull=never','--network=none','--read-only',
    '--cap-drop=ALL','--security-opt=no-new-privileges','--user=65534:65534',
    '--tmpfs','/tmp:rw,noexec,nosuid,nodev,size=64m,mode=1777','--memory=512m','--pids-limit=96',
    '-i','--entrypoint','/bin/sh',image,'-ec',
    'cat > /tmp/JarInventory.java && exec java -XX:-UsePerfData -Xmx256m -Dfile.encoding=UTF-8 /tmp/JarInventory.java "$1"',
    'inventory',pom.toString('base64')],source)
  return parse(image,evidence)
}

function parse(image,evidence) {
  const report={generated:new Date().toISOString(),target,image,
    pomSha256:createHash('sha256').update(pom).digest('hex'),direct:[],jars:[]}
  const index = new Map()
  for (const line of evidence.split(/\r?\n/)) {
    const [type,file,a='',b='',c='',d='',e='',f=''] = line.split('\t')
    if (type==='java') report.java=[file,a].join(' ')
    else if (type==='tomcat') report.tomcat=[file,a].join(' ')
    else if (type==='direct') report.direct.push({group:file,artifact:a,version:b,scope:c||'compile'})
    else if (type==='jar') {
      assert.match(a,/^[0-9a-f]{64}$/)
      const jar={file,sha256:a,title:b,version:c,bundle:d,bundleVersion:e,bundleLicense:f,
        coordinates:[],licenses:[],notices:[],errors:[],gaps:[]}
      index.set(file,jar)
      report.jars.push(jar)
    } else {
      const row=index.get(file)
      assert(row,'Unexpected inventory output')
      if (type==='coords') row.coordinates.push({group:a,artifact:b,version:c,source:d})
      else if (type==='license') row.licenses.push({name:a,url:b,source:c})
      else if (type==='notice') row.notices.push({source:a,excerpt:b})
      else if (type==='error') row.errors.push({source:a,error:b})
      else throw new Error('Unrecognized metadata type')
    }
  }
  assert(report.java && report.tomcat && report.direct.length && report.jars.length,'Incomplete image report')
  for (const jar of report.jars) {
    const coordinate=jar.coordinates.find(x=>x.artifact+'-'+x.version+'.jar'===jar.file)
    const direct=report.direct.find(x=>coordinate
      ? x.group===coordinate.group && x.artifact===coordinate.artifact
      : x.artifact+'-'+x.version+'.jar'===jar.file)
    jar.kind=direct ? (coordinate?'直接':'直接候选') : '未直接声明'
    if (direct) {
      direct.found=jar.file
      if (coordinate && coordinate.version!==direct.version) jar.gaps.push('版本与当前 POM 不同')
    }
    if (!coordinate) jar.gaps.push('缺少与文件名一致的 Maven 坐标')
    if (jar.coordinates.length>1) jar.gaps.push('含多个组件，逐项核对')
    if (!jar.licenses.some(x=>x.name||x.url) && !jar.bundleLicense) jar.gaps.push('缺许可证声明')
    if (!jar.notices.some(x=>/licen[cs]e|copying/i.test(x.source))) jar.gaps.push('未定位许可正文文件')
    if (jar.errors.length) jar.gaps.push('部分元数据不可读')
  }
  report.missing=report.direct.filter(x=>!x.found && !['test','provided','system','import'].includes(x.scope))
  return report
}
const escape = text => String(text).replace(/\|/g,'\\|').replace(/</g,'&lt;').replace(/>/g,'&gt;')
function render(report) {
  const {generated,target,image,java,tomcat,direct,jars,missing}=report
  const head=[
    generated+' UTC · '+target,'','镜像 ID 为 '+image,'','本地 pom.xml SHA-256 为 '+report.pomSha256,
    '','运行环境为 '+java+' · '+tomcat,'',
    '共 '+jars.length+' 个应用 JAR，当前 POM 直接声明 '+direct.length+' 项（含测试与容器提供项）。',
    '声明取自 JAR 内嵌 POM 和清单。文件名匹配仅作候选。未直接声明项可能是传递依赖或手工打包项。',
    '离线结果未判定许可证兼容性、维护状态和漏洞情况。所有组件均需在发布前复核。',''
  ]
  const all=['# 本地完整版依赖与许可证证据','',...head,
    '| 文件 | 来源 | 内嵌坐标或版本 | 声明 | 许可及告知文件 |',
    '| --- | --- | --- | --- | --- |']
  const gaps=['# 待复核依赖与证据缺口','',...head,
    '## 直接运行依赖中未匹配 JAR 的项目','',
    ...(!missing.length?['无。']:missing.map(x=>'- '+escape(x.group+':'+x.artifact+':'+x.version))),
    '','## JAR 证据缺口','']
  for (const j of jars) {
    const ids=j.coordinates.map(x=>[x.group,x.artifact,x.version].join(':'))
    const licenses=[...new Set([j.bundleLicense,...j.licenses.map(x=>x.name||x.url)].filter(Boolean))]
    const cells=[j.file,j.kind,ids.join(' / ')||j.version||j.bundleVersion||'待核实',licenses.join(' / ')||'待核实',
      j.notices.map(x=>x.source).join(' / ')||'待核实']
    all.push('| '+cells.map(escape).join(' | ')+' |')
    if (j.gaps.length) gaps.push('- '+escape(j.file)+' · '+j.gaps.join('、'))
  }
  gaps.push('','## 发布前人工复核','',
    '逐个确认父 POM 或上游原始发行包中的许可、再分发和 NOTICE 义务。核对 Java、Tomcat、MySQL 服务、浏览器脚本、字体与图片的独立清单。用经批准的漏洞库核对实际版本并记录处置。')
  return {all:all.join('\n')+'\n',gaps:gaps.join('\n')+'\n'}
}
if (require.main===module) {
  const report=scan()
  const output=path.join(root,'data','qa')
  fs.mkdirSync(output,{recursive:true})
  const result=render(report)
  fs.writeFileSync(path.join(output,'dependencies.json'),JSON.stringify(report,null,2)+'\n')
  fs.writeFileSync(path.join(output,'dependencies.md'),result.all)
  fs.writeFileSync(path.join(output,'dependency-gaps.md'),result.gaps)
  console.log('INVENTORY jars='+report.jars.length+' review='+report.jars.filter(x=>x.gaps.length).length+
    ' missing='+report.missing.length+' | data/qa/dependencies.md + dependency-gaps.md + dependencies.json')
}
module.exports={parse,render}
