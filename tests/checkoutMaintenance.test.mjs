import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { requireAdmission, maintenanceResponse } from '../src/lib/checkoutMaintenance.js';

const hooks = registerHooks({
  resolve(name, context, next) {
    const mocks = {
      'server-only': 'export {}',
      '@/generated/prisma/client': 'export const Prisma={}',
      '@/lib/bankAccounts': 'export const getDefaultActiveBankAccount=async()=>null, serializeBankAccount=()=>null',
      '@/lib/customerAuth': 'export const getCurrentCustomer=()=>null',
      '@/lib/env': 'export const getCustomerSessionSecret=()=>"isolated-test-only"',
      '@/lib/prisma': 'export const prisma={}',
      '@/lib/settings': 'export const getSettings=async()=>({values:{cardPaymentEnabled:true}})',
    };
    if (Object.hasOwn(mocks,name)) return {shortCircuit:true,url:'data:text/javascript,'+encodeURIComponent(mocks[name])};
    return next(name,context);
  },
});
const { convertPurchaseRequestInTransaction: convert } = await import('../src/lib/purchaseRequestOrders.js');
const { buildManualPaymentAccess, verifyReceiptCapability } = await import('../src/lib/manualPayments.js');
hooks.deregister();

test('paused account pay and admin conversion cannot create an order', async () => {
  for (const markPaid of [false,true]) {
    await assert.rejects(convert({$queryRaw:async()=>[{paused:true}]},{status:'approved',finalToman:8000},{markPaid}), e=>{
      const response = maintenanceResponse(e);
      assert.equal(response.status,503);
      assert.equal(response.headers.get('Retry-After'),'120');
      return e.code === 'CHECKOUT_MAINTENANCE';
    });
  }
});

test('existing request payment and signed receipt access do not need new admission', async () => {
  const current = {order:{id:'existing',customerId:'customer',status:'pending',payments:[
    {id:'card',method:'CARD',status:'pending',amount:9000},
  ]}};
  const result = await convert({},current);
  assert.equal(result,current);
  const access = await buildManualPaymentAccess(result.order,{includeCapability:true});
  assert.equal(access.cardPaymentEnabled,true);
  assert.equal((await verifyReceiptCapability(access.uploadToken)).orderId,'existing');
});

test('missing control fails closed and only admitted orders receive a local marker',async()=>{
  let rows=[], marked=0;
  const tx={$queryRaw: async ([sql])=>{
    if(sql.includes('set_config')) {assert.match(sql,/'on',true/); marked++;return [];}
    assert.match(sql,/FOR SHARE/);
    return rows;
  }};
  await assert.rejects(requireAdmission(tx),{code:'CHECKOUT_MAINTENANCE'});
  rows=[{paused:true}];
  await assert.rejects(requireAdmission(tx,true),{code:'PRICING_MAINTENANCE'});
  rows=[{paused:false}];
  await requireAdmission(tx,true);
  assert.equal(marked,0);
  await requireAdmission(tx);
  assert.equal(marked,1);
});
