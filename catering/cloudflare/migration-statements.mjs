// Local D1 test runners must keep trigger bodies together, including CASE expressions.
export function migrationStatements(source){
 const statements=[];let current='',depth=0,trigger=false;
 const tokens=source.match(/--[^\n]*|\/\*[\s\S]*?\*\/|'(?:''|[^'])*'|"(?:""|[^"])*"|[a-zA-Z_]+|;|[^]/g)||[];
 for(const token of tokens){if(token.startsWith('--')||token.startsWith('/*')){current+=' ';continue;}current+=token;if(/^\s*CREATE\s+TRIGGER\b/i.test(current))trigger=true;
  if(trigger){if(/^(BEGIN|CASE)$/i.test(token))depth++;if(/^END$/i.test(token))depth--;}
  if(token===';'&&depth===0){if(current.trim())statements.push(current.trim());current='';trigger=false;}
 }
 if(current.trim())statements.push(current.trim());return statements;
}
