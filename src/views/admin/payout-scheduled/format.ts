export const money=(satang:number)=>new Intl.NumberFormat("en-TH",{style:"currency",currency:"THB",maximumFractionDigits:2}).format(satang/100);
export const date=(value:string)=>new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Bangkok",day:"numeric",month:"short",year:"numeric"}).format(new Date(value.length===10?value+"T12:00:00Z":value));
