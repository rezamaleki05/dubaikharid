import 'server-only';
import {Prisma} from '@/generated/prisma/client';
const isNull={discountPolicy:{equals:Prisma.AnyNull}};
const mode=value=>({discountPolicy:{path:['mode'],equals:value}});
function policy(state,now){
 const clauses=[{OR:[mode('EXACT'),mode('PERCENT')]}];
 const before={discountPolicy:{path:['startsAt'],lte:now}},after={discountPolicy:{path:['endsAt'],gt:now}};
 const noStart={discountPolicy:{path:['startsAt'],equals:Prisma.JsonNull}},noEnd={discountPolicy:{path:['endsAt'],equals:Prisma.JsonNull}};
 if(state==='ACTIVE')clauses.push({OR:[noStart,before]},{OR:[noEnd,after]});
 if(state==='SCHEDULED')clauses.push({discountPolicy:{path:['startsAt'],gt:now}});
 if(state==='EXPIRED')clauses.push({discountPolicy:{path:['endsAt'],lte:now}});
 return {AND:clauses};
}
export function productDiscountWhere(state='ACTIVE',now=new Date().toISOString()){
 if(!['ANY','NONE','ACTIVE','SCHEDULED','EXPIRED','HAS'].includes(state))throw new Error('INVALID_DISCOUNT_FILTER');
 if(state==='ANY')return {};
 const selected=state==='NONE'?'HAS':state;
 const legacy={AND:[isNull,{hasDiscount:true,discountPercent:{gt:0,lt:100}}]};
 const parent={OR:[policy(selected,now),...(['ACTIVE','HAS'].includes(selected)?[legacy]:[])]};
 const inheritance={OR:[mode('INHERIT'),{AND:[isNull,{discountPercentOverride:null}]}]};
 const variants={OR:[policy(selected,now),...(['ACTIVE','HAS'].includes(selected)?[{AND:[isNull,{discountPercentOverride:{gt:0,lt:100}}]}]:[])]};
 const result={OR:[{AND:[parent,{variants:{some:{isActive:true,...inheritance}}}]},{variants:{some:{isActive:true,...variants}}}]};
 return state==='NONE'?{NOT:result}:result;
}
