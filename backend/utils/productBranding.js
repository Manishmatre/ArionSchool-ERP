// Read-time compatibility for databases created with the old factory settings.
// Only known defaults are mapped. Custom schools, logos, URLs and issued IDs stay unchanged.
const product = 'ArionSchool ERP';
const company = 'ArionexTech';
const logo = '/arionschool-logo.png';
const oldProduct = /^(?:ses[ -]?educare|arion school)(?: school management system| school erp| erp)?$/i;
const oldCompany = /^startology educare\s+services (?:private limited|pvt\.?\s*ltd\.?)$/i;
const oldHost = /^(?:https?:\/\/)?(?:www\.|myapp\.|admin\.)?seseducare\.com\/?$/i;
const oldEmail = /^(?:seseducare@gmail\.com|(?:support|info)@seseducare\.com)$/i;
const oldLogo = /^\/?seseducare-logo\.png$/i;

function updateDefaults(data, kind) {
  if (!data) return;
  if (kind === 'school') {
    const { identity, visual, login, email, document } = data;
    if (oldProduct.test(identity?.schoolName)) identity.schoolName = product;
    if (/^SES$/i.test(identity?.shortName)) identity.shortName = 'Arion';
    if (oldEmail.test(identity?.contact?.email)) identity.contact.email = 'support@arionschool.com';
    if (oldHost.test(identity?.contact?.websiteUrl)) identity.contact.websiteUrl = 'https://arionschool.com';
    for (const field of ['logoUrl', 'secondaryLogoUrl', 'loginLogoUrl', 'faviconUrl']) {
      if (oldLogo.test(visual?.[field])) visual[field] = field === 'faviconUrl' ? '/favicon.ico' : logo;
    }
    if (login?.welcomeTitle && oldProduct.test(login.welcomeTitle.replace(/^Welcome to /i, ''))) {
      login.welcomeTitle = 'Welcome to ' + (identity?.schoolName || product);
    }
    if (oldProduct.test(email?.senderName)) email.senderName = product;
    if (/^(?:Powered by|This is an automated notification from) (?:ses educare|arion school)\b/i.test(email?.footerText)) {
      email.footerText = product + ' by ' + company;
    }
    if (oldProduct.test(document?.reportHeader)) document.reportHeader = product;
  } else if (kind === 'platform') {
    if (oldProduct.test(data.productName)) data.productName = product;
    if (oldCompany.test(data.companyName)) data.companyName = company;
    if (oldEmail.test(data.supportEmail)) data.supportEmail = 'support@arionschool.com';
    for (const [key, host] of Object.entries({
      primaryDomain: 'arionschool.com', appDomain: 'app.arionschool.com', adminConsoleDomain: 'admin.arionschool.com'
    })) {
      if (oldHost.test(data[key])) data[key] = host;
    }
    if (data.maintenanceMessage) data.maintenanceMessage = data.maintenanceMessage.replace(/^SES Educare is undergoing/i, product + ' is undergoing');
  } else if (kind === 'company') {
    if (oldCompany.test(data.name) || oldProduct.test(data.name)) data.name = company;
    if (oldCompany.test(data.legalName)) data.legalName = company;
    if (oldLogo.test(data.logo)) data.logo = logo;
    if (oldEmail.test(data.email)) data.email = 'support@arionschool.com';
    if (oldHost.test(data.website)) data.website = 'https://arionschool.com';
    if (data.cin === 'U85499CT2024PTC016832') delete data.cin;
    if (data.registrationNumber === 'UDYAM-CG-14-0012948') delete data.registrationNumber;
    if (data.description === 'An ISO 9001:2015 Certified Educational Institution') {
      data.description = product;
      if (data.isoNumber === 'ISO 9001:2015') delete data.isoNumber;
    }
  }
}

function useBrandDefaults(schema, kind) {
  schema.pre('init', raw => updateDefaults(raw, kind));
  schema.post(['findOne', 'find', 'findOneAndUpdate'], function (result) {
    if (!this.mongooseOptions().lean) return;
    for (const record of Array.isArray(result) ? result : [result]) updateDefaults(record, kind);
  });
}

module.exports = { product, company, logo, useBrandDefaults };
