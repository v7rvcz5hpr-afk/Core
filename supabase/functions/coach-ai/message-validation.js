export const MAX_MESSAGES=8;
export const MAX_USER_MESSAGE_CHARS=1400;
export const MAX_ASSISTANT_MESSAGE_CHARS=2200;
export const MAX_TOTAL_MESSAGE_CHARS=6500;

export function validateMessages(input) {
 if(!Array.isArray(input)||input.length<1||input.length>MAX_MESSAGES)return {ok:false};
 const messages=[];
 let total=0;
 for(const item of input){
  if(!item||typeof item!=="object"||Array.isArray(item))return {ok:false};
  const role=item.role;
  if(role!=="user"&&role!=="assistant")return {ok:false};
  if(typeof item.content!=="string")return {ok:false};
  const content=item.content.trim();
  const max=role==="user"?MAX_USER_MESSAGE_CHARS:MAX_ASSISTANT_MESSAGE_CHARS;
  if(!content||content.length>max)return {ok:false};
  total+=content.length;
  if(total>MAX_TOTAL_MESSAGE_CHARS)return {ok:false};
  messages.push({role,content});
 }
 if(messages[messages.length-1]?.role!=="user")return {ok:false};
 return {ok:true,messages};
}
