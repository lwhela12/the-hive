/** A provider accepting an email does not establish inbox delivery. */
export function vintageFeedbackReceipt(data:unknown):{emailed:boolean;text:string}|null {
 if(!data||typeof data!=='object'||Array.isArray(data))return null;
 const receipt=data as Record<string,unknown>;
 if(receipt.stored!==true||typeof receipt.id!=='string'||!receipt.id.trim()||typeof receipt.emailed!=='boolean')return null;
 return {emailed:receipt.emailed,text:receipt.emailed?'Saved and sent for delivery to Nat.':'Saved safely. Email delivery could not be confirmed, so the HIVE team can recover your note.'};
}
