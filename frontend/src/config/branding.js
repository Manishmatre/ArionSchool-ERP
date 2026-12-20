/**
 * ArionSchool ERP - Centralized School ERP Branding
 * Organization: ArionexTech
 * Product: ArionSchool ERP
 */

export const ARION_DEFAULT_BRANDING = {
  identity: {
    schoolName: 'ArionSchool ERP',
    shortName: 'Arion',
    motto: 'One Platform. Complete School Management.',
    description: 'School management platform for students, families, staff and school leaders.',
    affiliationBoard: 'CBSE',
    registrationNumber: '',
    address: {
      street: '',
      city: '',
      state: '',
      pincode: '',
      country: 'India'
    },
    contact: {
      phone: import.meta.env.VITE_SUPPORT_PHONE || '',
      email: import.meta.env.VITE_SUPPORT_EMAIL || '',
      websiteUrl: 'https://arionschool.com'
    }
  },
  visual: {
    logoUrl: '/arionschool-logo.png',
    secondaryLogoUrl: '/arionschool-logo.png',
    loginLogoUrl: '/arionschool-logo.png',
    faviconUrl: '/favicon.ico',
    primaryColor: '#0f172a',    // Deep Navy Blue
    secondaryColor: '#2563eb',  // Royal Blue
    accentColor: '#0ea5e9',     // Cyan / Sky Blue
    backgroundColor: '#f8fafc', // Clean White / Light Grey
    headerColor: '#0f172a',
    sidebarColor: '#0f172a',
    themeMode: 'brand-chrome'
  },
  login: {
    welcomeTitle: 'Welcome to ArionSchool ERP',
    welcomeSubtitle: 'Unified School Management ERP Platform',
    bannerImageUrl: '',
    bgImageUrl: '',
    showPlatformAttribution: true
  },
  whiteLabel: {
    enabled: false,
    customDomain: '',
    subdomain: '',
    status: 'active'
  },
  attribution: {
    productName: 'ArionSchool ERP',
    developerCompany: 'ArionexTech',
    poweredByText: 'ArionSchool ERP by ArionexTech',
    copyright: `© ${new Date().getFullYear()} ArionSchool ERP. All rights reserved.`
  }
};

export default ARION_DEFAULT_BRANDING;

