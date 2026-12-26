/* End-to-end acceptance against the independent Express API + Mongo replica set.
 * Set ADMIN_EMAIL and ADMIN_PASSWORD for an existing admin. Can also be run
 * through the Next.js /api proxy with TEST_URL=http://localhost:3000. */
const assert=require('node:assert/strict');const sharp=require('sharp');const {randomUUID}=require('crypto');const {MongoClient,ObjectId}=require('mongodb');
require('dotenv').config({ path: require('node:path').join(__dirname, '../.env') });
const base=process.env.TEST_URL||'http://127.0.0.1:4000';const uuid=randomUUID().slice(0,8);const qaClientIp=`198.18.${parseInt(uuid.slice(0,2),16)}.${parseInt(uuid.slice(2,4),16)}`;let admin='',customer='';let count=0;
async function call(path,{method='GET',body,cookie='',status=200,form,origin}={}){
  const headers={'X-Forwarded-For':qaClientIp,...(cookie?{Cookie:cookie}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{}),...(origin?{Origin:origin}:{})};
  const response=await fetch(`${base}${path}`,{method,headers,body:body===undefined?form:JSON.stringify(body),signal:AbortSignal.timeout(20000),redirect:'manual'});
  let data;try{data=await response.json();}catch{data={};}
  assert.equal(response.status,status,`${method} ${path}: expected ${status}, got ${response.status}: ${JSON.stringify(data).slice(0,500)}`);
  return {data,cookie:response.headers.get('set-cookie')?.split(';')[0]||''};
}
const check=(condition,label)=>{assert(condition,label);console.log(`PASS ${++count}: ${label}`);};
(async()=>{
  const health=(await call('/api/health')).data;check(health.ok&&health.database?.status==='connected'&&['demo','live'].includes(health.payments.mode)&&(health.payments.mode==='demo'||health.payments.liveReady)&&health.notifications.whatsApp==='redirect_only','Mongo connected, configured payment mode and redirect-only WhatsApp');
  const list=(await call('/api/products?brand=CEAT&q=DEMO')).data;check(list.total>=1&&list.items.some(x=>x.isDemo),'demo fixtures visible from database');
  const categories=(await call('/api/categories')).data;const brands=(await call('/api/brands')).data;check(categories.items.length>=4&&brands.items.length>=5,'dynamic category and brand APIs');
  const filter=(await call('/api/products?category=Bike&availability=available&sort=price_asc')).data;check(filter.items.length>0&&filter.items.every(x=>x.category==='Bike'&&x.stockQty>0)&&filter.items.every((x,i)=>i===0||x.pricePaise>=filter.items[i-1].pricePaise),'database category, stock and sort filtering');
  const sizeList=(await call('/api/products?size=205%2F55%20R16')).data;check(sizeList.items.some(x=>x.tyre.width===205),'structured size filter');
  const finder=(await call('/api/tyre-finder/search',{method:'POST',body:{method:'size',width:205,aspectRatio:55,rimDiameter:16}})).data;check(finder.items.length>0&&finder.items.every(x=>x.tyre.width===205&&x.tyre.aspectRatio===55&&x.tyre.rimDiameter===16),'size finder queries database');
  await call('/api/tyre-finder/search',{method:'POST',body:{method:'size',width:205},status:400});check(true,'incomplete finder request rejected');
  await call('/api/admin/dashboard',{status:401});await call('/api/requests',{method:'POST',body:{},status:401});check(true,'admin and purchase APIs protected');
  await call('/api/auth/login',{method:'POST',body:{email:'fake@example.test',password:'wrong'},status:401});
  const adminLogin=await call('/api/auth/login',{method:'POST',body:{email:process.env.ADMIN_EMAIL,password:process.env.ADMIN_PASSWORD}});admin=adminLogin.cookie;check(adminLogin.data.user.role==='admin'&&admin.startsWith('jm_session='),'admin authentication and HTTP-only session');
  const cEmail=`qa-${uuid}@jmtyres.test`;const pass='StrongPassword-123!';const registered=await call('/api/auth/register',{method:'POST',body:{name:'QA Customer',email:cEmail,phone:'918300000000',password:pass},status:201});customer=registered.cookie;check(registered.data.user.role==='customer'&&!(JSON.stringify(registered.data).includes('passwordHash')),'customer registration and no password hash exposure');
  await call('/api/admin/products',{cookie:customer,status:403});await call('/api/auth/profile',{cookie:admin,method:'PATCH',body:{name:'Wrong role',phone:'918300000000'},status:403});
  check(true,'customer cannot access admin data; admin cannot use customer-only profile API');
  const originSpoof=await fetch(`${base}/api/enquiries`,{method:'POST',headers:{Origin:'https://untrusted.example','X-Forwarded-Host':'untrusted.example','Content-Type':'application/json'},body:'{}'});
  check(originSpoof.status===403,'forged forwarded-host cannot bypass cross-origin mutation guard');
  const imageBytes=await sharp({create:{width:96,height:96,channels:3,background:'#62816a'}}).jpeg().toBuffer();const form=new FormData();form.append('file',new Blob([imageBytes],{type:'image/jpeg'}),'qa-test.jpg');
  const localUploads=health.images==='local_development';
  const upload=await call('/api/admin/products/images',{cookie:admin,method:'POST',form,status:localUploads?201:503});
  const photo=localUploads?upload.data.url:'/demo/TireTread.jpg';
  check(localUploads ? photo.startsWith('/uploads/products/')&&(await fetch(base+photo)).status===200 : health.images==='not_configured'&&/Cloudflare R2/.test(upload.data.error)&&photo.startsWith('/demo/'),
    localUploads?'product image upload, conversion and local development storage':'production image uploads fail closed without R2; DEMO images remain frontend-owned');
  const product={name:`DEMO · QA Test Tyre ${uuid}`,sku:`QA-${uuid}`,brand:'QA Brand',category:'Car',description:'Fictional test tyre used only to verify CRUD, finder and approval transactions.',pricePaise:500000,stockQty:5,images:[{url:photo,alt:'Illustrative tyre photo'}],tyre:{width:205,aspectRatio:55,rimDiameter:16,loadIndex:'91',speedRating:'V',type:'Tubeless radial'},compatibility:[{vehicleType:'Car / SUV',make:'QA Make',model:'QA Model',variant:'',yearFrom:null,yearTo:null}],active:true,isDemo:true,featured:false};
  const created=(await call('/api/admin/products',{method:'POST',cookie:admin,body:product,status:201})).data.product;check(created.id&&created.tyre.size==='205/55 R16','admin product create stored in Mongo');
  const adminRequest=(await call('/api/requests',{method:'POST',cookie:admin,body:{productId:created.id,quantity:1,fulfillment:'pickup',message:'Admin purchase flow QA',phone:'918300000000'},status:201})).data.request;
  const adminOwn=(await call(`/api/requests/${adminRequest.requestId}`,{cookie:admin})).data.request;
  const adminMine=(await call('/api/requests/my',{cookie:admin})).data;
  check(adminOwn.requestId===adminRequest.requestId&&adminMine.items.some(x=>x.requestId===adminRequest.requestId),'signed-in admin can create and view own purchase request without another login');
  await call(`/api/admin/requests/${adminRequest.requestId}/reject`,{method:'PATCH',cookie:admin,body:{reason:'QA cleanup'}});
  const productDetail=(await call(`/api/products/${created.slug}`)).data.product;check(productDetail.sku===product.sku&&productDetail.images.length===1,'public product detail fetched by slug');
  const options=(await call('/api/tyre-finder/vehicle-options')).data.items;const matched=(await call('/api/tyre-finder/search',{method:'POST',body:{method:'vehicle',vehicleType:'Car / SUV',make:'QA Make',model:'QA Model'}})).data;
  const wrong=(await call('/api/tyre-finder/search',{method:'POST',body:{method:'vehicle',vehicleType:'Car / SUV',make:'QA Make',model:'Unknown'}})).data;
  check(options.some(x=>x.make==='QA Make')&&matched.items.some(x=>x.id===created.id)&&wrong.items.length===0,'vehicle finder uses explicit staff-entered compatibility only');
  const requestBody={productId:created.id,quantity:1,fulfillment:'pickup',message:'QA request',phone:'918300000000'};
  await call('/api/requests',{method:'POST',cookie:customer,body:{...requestBody,quantity:6},status:409});
  const requested=(await call('/api/requests',{method:'POST',cookie:customer,body:requestBody,status:201})).data.request;check(requested.status==='pending'&&requested.totalPaise===500000,'customer request stores product/price snapshot');
  await call(`/api/requests/${requested.requestId}/payment`,{method:'POST',cookie:customer,body:{},status:409});
  const approved=(await call(`/api/admin/requests/${requested.requestId}/approve`,{method:'PATCH',cookie:admin,body:{paymentType:'full'}})).data.request;
  const stock=(await call(`/api/products/${created.slug}`)).data.product.stockQty;check(approved.status==='awaiting_payment'&&stock===4,'admin approval atomically reserves one unit, no oversell');
  const logs=(await call('/api/admin/notifications',{cookie:admin})).data.items;check(logs.some(x=>x.subject?.includes('Low stock')&&x.message?.includes(product.sku))&&!logs.some(x=>x.channel==='whatsapp'),'low stock alert is recorded without any WhatsApp API attempt');
  await call(`/api/admin/products/${created.id}/stock`,{method:'PATCH',cookie:admin,body:{stockQty:5}});
  await call(`/api/admin/products/${created.id}/stock`,{method:'PATCH',cookie:admin,body:{stockQty:4}});
  const alertCycles=(await call('/api/admin/notifications',{cookie:admin})).data.items.filter(x=>x.key?.startsWith(`low-stock:${created.id}:`));
  check(alertCycles.length===2 && new Set(alertCycles.map(x=>x.key)).size===2,'replenishment to five rearms one low-stock alert on the next crossing');
  await call(`/api/admin/requests/${requested.requestId}/approve`,{method:'PATCH',cookie:admin,body:{paymentType:'full'},status:409});check(true,'repeat approval blocked; no double stock decrement');
  const payment=(await call(`/api/requests/${requested.requestId}/payment`,{method:'POST',cookie:customer,body:{}})).data.payment;check(payment.mode==='demo'&&payment.status==='pending'&&!payment.gatewayOrderId,'demo payment separate from Razorpay');
  await call('/api/payments/demo/verify',{method:'POST',cookie:customer,body:{paymentId:payment.id},status:409});
  await call('/api/payments/demo/accept',{method:'POST',cookie:customer,body:{paymentId:payment.id}});
  const verified=(await call('/api/payments/demo/verify',{method:'POST',cookie:customer,body:{paymentId:payment.id}})).data;
  check(verified.payment.status==='successful'&&verified.notice.includes('DEMO'),'separate demo accept/verify succeeds without real payment');
  const paid=(await call(`/api/requests/${requested.requestId}`,{cookie:customer})).data.request;check(paid.status==='paid'&&paid.paymentStatus==='successful'&&paid.payments.length===1,'customer order history and verified transaction record');
  const dashboard=(await call('/api/admin/dashboard',{cookie:admin})).data;check(dashboard.realSuccessfulPayments.totalPaise===0,'demo payment excluded from real revenue');
  const second=(await call('/api/requests',{method:'POST',cookie:customer,body:{...requestBody,quantity:2},status:201})).data.request;
  await call(`/api/admin/requests/${second.requestId}/approve`,{method:'PATCH',cookie:admin,body:{paymentType:'advance',advancePaise:200000}});
  const advance=(await call(`/api/requests/${second.requestId}/payment`,{method:'POST',cookie:customer,body:{}})).data.payment;
  await call('/api/payments/demo/fail',{method:'POST',cookie:customer,body:{paymentId:advance.id}});
  const retry=(await call(`/api/requests/${second.requestId}/payment`,{method:'POST',cookie:customer,body:{}})).data.payment;
  await call('/api/payments/demo/accept',{method:'POST',cookie:customer,body:{paymentId:retry.id}});
  await call('/api/payments/demo/verify',{method:'POST',cookie:customer,body:{paymentId:retry.id}});
  const partial=(await call(`/api/requests/${second.requestId}`,{cookie:customer})).data.request;
  check(partial.paymentStatus==='partially_paid'&&partial.paidPaise===200000&&partial.status==='awaiting_payment','advance payment and retry after simulated failure');
  await call(`/api/admin/requests/${second.requestId}/complete`,{method:'PATCH',cookie:admin,body:{offlineBalancePaidPaise:800000}});
  check((await call(`/api/requests/${second.requestId}`,{cookie:customer})).data.request.status==='completed','admin records offline balance before completion');
  await call(`/api/admin/products/${created.id}/stock`,{method:'PATCH',cookie:admin,body:{stockQty:1}});
  const pending=await Promise.all([call('/api/requests',{method:'POST',cookie:customer,body:requestBody,status:201}),call('/api/requests',{method:'POST',cookie:customer,body:requestBody,status:201})]);
  const concurrent=await Promise.all(pending.map(x=>call(`/api/admin/requests/${x.data.request.requestId}/approve`,{method:'PATCH',cookie:admin,body:{paymentType:'full'},status:200}).catch(e=>e)));
  const success=concurrent.filter(x=>x.data?.request?.status==='awaiting_payment');const failures=concurrent.filter(x=>x instanceof Error);
  check(success.length===1&&failures.length===1&&(await call(`/api/products/${created.slug}`)).data.product.stockQty===0,'concurrent approvals cannot oversell stock');
  const detail=(await call(`/api/products/${created.slug}`)).data.product;check(detail.stockStatus==='On Order','zero stock exposed to product CTA');
  await call('/api/requests',{method:'POST',cookie:customer,body:requestBody,status:409});
  await call(`/api/admin/requests/${success[0].data.request.requestId}/cancel`,{method:'PATCH',cookie:admin,body:{reason:'QA cancellation with explicit restock'}});
  check((await call(`/api/products/${created.slug}`)).data.product.stockQty===1,'cancellation restores reserved stock explicitly');
  await call(`/api/admin/requests/${pending.find(x=>x.data.request.requestId!==success[0].data.request.requestId).data.request.requestId}/reject`,{method:'PATCH',cookie:admin,body:{reason:'QA requested stock unavailable'}});
  const inquiry=(await call('/api/enquiries',{method:'POST',body:{name:'QA Customer',phone:'918300000000',email:cEmail,vehicleType:'Car / SUV',requirement:'QA tyre enquiry',message:'Checking the saved enquiry workflow.'},status:201})).data;check(inquiry.id&&((await call('/api/admin/enquiries',{cookie:admin})).data.items.some(x=>x.id===inquiry.id)),'contact enquiry saved and visible to admin');
  const old=(await call('/api/admin/products/'+created.id,{cookie:admin})).data.product;
  await call('/api/admin/products/'+created.id,{method:'PUT',cookie:admin,body:{...product,stockQty:1,images:[],pricePaise:550000}});
  const removed=(await call(`/api/admin/products/images?url=${encodeURIComponent(photo)}`,{method:'DELETE',cookie:admin,status:localUploads?200:409})).data;
  check((localUploads?removed.deleted:/Remove the image from all products/.test(removed.error))&&old.images.length===1,
    localUploads?'product edit and uploaded-image removal from storage':'product edit and protected DEMO image cannot be deleted via upload endpoint');
  const content=(await call('/api/admin/content/home',{cookie:admin})).data.content;
  await call('/api/admin/content/home',{method:'PUT',cookie:admin,body:{...content,catalogueHeading:'QA test heading'}});
  check((await call('/api/content/home')).data.content.catalogueHeading==='QA test heading','admin-managed homepage content fetched from database');
  await call('/api/admin/content/home',{method:'PUT',cookie:admin,body:content});
  await call('/api/auth/forgot-password',{method:'POST',body:{email:cEmail}});
  const resetLog=(await call('/api/admin/notifications',{cookie:admin})).data.items.find(x=>x.subject==='Reset your password'&&x.recipient===cEmail);
  const previewHost=process.env.E2B_SANDBOX_ID ? `3000-${process.env.E2B_SANDBOX_ID}.e2b.app` : new URL(process.env.SITE_URL || 'http://localhost:3000').host;
  check(new URL(resetLog.link).host===previewHost,'reset outbox link points to a browser-reachable preview host, not localhost');
  const token=new URL(resetLog.link).searchParams.get('reset');
  await call('/api/auth/reset-password',{method:'POST',body:{token,password:'NewStrongPassword123!'}});
  await call('/api/auth/login',{method:'POST',body:{email:cEmail,password:pass},status:401});
  check((await call('/api/auth/login',{method:'POST',body:{email:cEmail,password:'NewStrongPassword123!'}})).data.user.role==='customer','single-use password reset and old password invalidation');
  const deleted=(await call(`/api/admin/products/${created.id}`,{method:'DELETE',cookie:admin})).data;check(deleted.archived&&!(await call('/api/products?brand=QA%20Brand')).data.items.some(x=>x.id===created.id),'product with historical requests archived, not exposed publicly');
  await call('/api/admin/dashboard',{cookie:customer,status:401});await call('/api/payments/webhook',{method:'POST',body:{},status:health.payments.webhookReady?401:503});
  check(true,'password reset revokes old sessions; unsigned webhook fails closed');

  // --- Hardening checks (H-02..H-05): order concurrency, expiry, unpaid cap, proxy-aware limits ---
  const buyer=(await call('/api/auth/login',{method:'POST',body:{email:cEmail,password:'NewStrongPassword123!'}})).cookie;
  const rawPost=(path,cookie,body={},ip=qaClientIp)=>fetch(`${base}${path}`,{method:'POST',headers:{'X-Forwarded-For':ip,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(body)}).then(async r=>({status:r.status,data:await r.json().catch(()=>({}))}));
  const orderProduct={...product,name:`DEMO · QA Order Tyre ${uuid}`,sku:`QA-ORD-${uuid}`,stockQty:30,pricePaise:120000,images:[],featured:false};
  const orderProductCreated=(await call('/api/admin/products',{method:'POST',cookie:admin,body:orderProduct,status:201})).data.product;
  const address={name:'QA Customer',phone:'918300000000',email:cEmail,line1:'QA Flat 1',line2:'',city:'Mumbai',state:'Maharashtra',pincode:'400080',landmark:''};
  const orderBody={items:[{productId:orderProductCreated.id,quantity:1}],address,paymentMethod:'upi',notes:''};
  const placeOrder=()=>call('/api/orders',{method:'POST',cookie:buyer,body:orderBody,status:201});
  const o1=(await placeOrder()).data.order;
  const starts=await Promise.all([rawPost(`/api/orders/${o1.orderId}/payment`,buyer),rawPost(`/api/orders/${o1.orderId}/payment`,buyer)]);
  check(starts.every(x=>x.status===200&&x.data.payment?.mode==='demo'&&x.data.payment?.amountPaise===120000),'parallel payment start returns one idempotent pending payment');
  const payRace=await Promise.all([rawPost(`/api/orders/${o1.orderId}/payment/demo`,buyer),rawPost(`/api/orders/${o1.orderId}/payment/demo`,buyer)]);
  check(payRace.map(x=>x.status).sort().join(',')==='200,409','parallel payment verification accepts exactly one winner');
  const o2=(await placeOrder()).data.order;
  await rawPost(`/api/orders/${o2.orderId}/payment`,buyer);
  const cancelPayRace=await Promise.all([rawPost(`/api/orders/${o2.orderId}/cancel`,buyer,{reason:'QA race cancel'}),rawPost(`/api/orders/${o2.orderId}/payment/demo`,buyer)]);
  const o2Final=(await call(`/api/orders/${o2.orderId}`,{cookie:buyer})).data.order;
  check(cancelPayRace.map(x=>x.status).sort().join(',')==='200,409' && (o2Final.paymentStatus==='paid' ? o2Final.status==='confirmed' : o2Final.status==='cancelled'&&!o2Final.stockReserved),'concurrent cancel and payment leave one consistent final state');
  const o3=(await placeOrder()).data.order;
  const stockBeforeExpiry=(await call(`/api/products/${orderProductCreated.slug}`)).data.product.stockQty;
  const mongo=new MongoClient(process.env.MONGODB_URI);await mongo.connect();
  const testDb=mongo.db(process.env.MONGODB_DB||'jmtyres');
  const windowMinutes=Math.max(5,Number(process.env.ORDER_PAYMENT_WINDOW_MINUTES||30)||30);
  await testDb.collection('orders').updateOne({orderId:o3.orderId},{$set:{createdAt:new Date(Date.now()-(windowMinutes+1)*60000)}});
  const o3Expired=(await call(`/api/orders/${o3.orderId}`,{cookie:buyer})).data.order;
  const stockAfterExpiry=(await call(`/api/products/${orderProductCreated.slug}`)).data.product.stockQty;
  const expiryAudit=await testDb.collection('audit_logs').findOne({type:'expire_order',orderId:new ObjectId(o3Expired.id)});
  check(o3Expired.status==='cancelled'&&o3Expired.stockReserved===false&&stockAfterExpiry===stockBeforeExpiry+1&&!!expiryAudit,'stale unpaid online order expires, restores stock and writes an audit entry');
  const maxActive=Math.max(1,Number(process.env.MAX_ACTIVE_UNPAID_ORDERS||5)||5);
  if (maxActive<=10) {
    const capOrders=[];
    for (let i=0;i<maxActive;i+=1) capOrders.push((await placeOrder()).data.order);
    const capped=await rawPost('/api/orders',buyer,orderBody);
    check(capped.status===409&&/unpaid online orders/.test(capped.data.error||''),'active unpaid online order cap blocks new unpaid orders');
    for (const order of capOrders) await rawPost(`/api/orders/${order.orderId}/cancel`,buyer,{reason:'QA cap cleanup'});
  }
  await mongo.close();
  await call(`/api/admin/products/${orderProductCreated.id}`,{method:'DELETE',cookie:admin});
  const rlEmail=`ratelimit-${uuid}@jmtyres.test`;
  const rlStatuses=[];
  for (let i=0;i<11;i+=1) {
    const r=await fetch(`${base}/api/auth/login`,{method:'POST',headers:{'X-Forwarded-For':`198.51.100.${i+1}`,'Content-Type':'application/json'},body:JSON.stringify({email:rlEmail,password:'wrong-password'})});
    rlStatuses.push(r.status);
  }
  check(rlStatuses.slice(0,10).every(s=>s===401)&&rlStatuses[10]===429,'login limit is enforced per account across different client IPs');
  const otpStatuses=[];
  for (let i=0;i<6;i+=1) {
    const r=await fetch(`${base}/api/auth/otp/request`,{method:'POST',headers:{'X-Forwarded-For':`198.51.100.${200+i}, 203.0.113.202`,'Content-Type':'application/json'},body:JSON.stringify({phone:`91990000${String(1000+i).padStart(4,'0')}`})});
    otpStatuses.push(r.status);
  }
  const freshIp=await fetch(`${base}/api/auth/otp/request`,{method:'POST',headers:{'X-Forwarded-For':'198.51.100.250, 203.0.113.203','Content-Type':'application/json'},body:JSON.stringify({phone:'919900002000'})});
  check(otpStatuses.slice(0,5).every(s=>s===200)&&otpStatuses[5]===429&&freshIp.status===200,'trusted proxy hop count isolates client IPs and ignores spoofed left-most X-Forwarded-For');
  console.log(`\n${count} acceptance API checks passed against ${base}. QA records are DEMO and intentionally archived.\n`);
})().catch(error=>{console.error('FAIL:',error);process.exit(1);});
