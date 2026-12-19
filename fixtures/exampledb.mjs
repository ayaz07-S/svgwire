// Small deterministic CLI for the local release rehearsal only.
const [verb,id]=process.argv.slice(2)
if(verb==='init'&&id==='--sample')console.log('Sample database ready')
else if(verb==='get'&&id==='sample-001'){
 if(process.env.EXAMPLE_RELEASE==='removed'){
  console.error('Unknown command: get')
  process.exitCode=1
 }else console.log('sample-001   Ada   '+(process.env.EXAMPLE_RELEASE==='changed'?'enabled':'active'))
}else process.exitCode=2
