export type LegalRouteKind = 'privacy' | 'terms';
export type LegalLanguageMode = 'bilingual' | 'en' | 'th';

export interface LegalScopeItem {
  scope: string;
  accessLabel: string;
  purposeEn: string;
  purposeTh: string;
}

export interface LegalSection {
  id: string;
  number: string;
  titleEn: string;
  titleTh: string;
  paragraphsEn?: string[];
  paragraphsTh?: string[];
  bulletsEn?: string[];
  bulletsTh?: string[];
  scopes?: LegalScopeItem[];
  limitedUseNotice?: {
    en: string;
    th: string;
  };
}

export interface LegalDocumentSpec {
  kind: LegalRouteKind;
  path: string;
  pageTitle: string;
  kicker: string;
  headingEn: string;
  headingTh: string;
  subtitleEn: string;
  subtitleTh: string;
  effectiveDate: string;
  lastUpdated: string;
  sections: LegalSection[];
}

export const APP_LEGAL_META = {
  appNameTh: 'เรียงเรื่องลั่น',
  appNameEn: 'Riang Rueang Lan',
  appFullTitle: 'เรียงเรื่องลั่น (Riang Rueang Lan)',
  domainUrl: 'https://riang-rueang-lan.vercel.app',
  homePageUrl: 'https://riang-rueang-lan.vercel.app/dashboard',
  privacyUrl: 'https://riang-rueang-lan.vercel.app/privacy',
  termsUrl: 'https://riang-rueang-lan.vercel.app/terms',
  contactEmail: 'dramaeveryday222@gmail.com',
} as const;

export const PRIVACY_POLICY_DOC: LegalDocumentSpec = {
  kind: 'privacy',
  path: '/privacy',
  pageTitle: 'Privacy Policy | เรียงเรื่องลั่น (Riang Rueang Lan)',
  kicker: 'LEGAL · PRIVACY POLICY · /PRIVACY',
  headingEn: 'Privacy Policy',
  headingTh: 'นโยบายความเป็นส่วนตัว',
  subtitleEn:
    'How Riang Rueang Lan collects, uses, stores, and protects information when you manage footage libraries and connect Google Drive.',
  subtitleTh:
    'อธิบายวิธีการเข้าถึง ใช้งาน จัดเก็บ และปกป้องข้อมูลของแอปพลิเคชัน เรียงเรื่องลั่น รวมถึงการเชื่อมต่อ Google Drive ผ่าน Google OAuth',
  effectiveDate: '2026-12-18',
  lastUpdated: '2026-12-18',
  sections: [
    {
      id: 'overview',
      number: '01',
      titleEn: 'Overview & Application Identity',
      titleTh: 'ภาพรวมและข้อมูลผู้ให้บริการแอปพลิเคชัน',
      paragraphsEn: [
        'Riang Rueang Lan ("the Application", accessible at https://riang-rueang-lan.vercel.app) is a video footage library, cooldown tracking, and Top-5 episode planning workspace designed for content production teams.',
        'This Privacy Policy explains what information the Application accesses—particularly when you authorize Google Drive via Google OAuth 2.0—and how that information is handled.',
      ],
      paragraphsTh: [
        'เรียงเรื่องลั่น ("แอปพลิเคชัน" ให้บริการที่ https://riang-rueang-lan.vercel.app) เป็นระบบจัดการคลังฟุตเทจ ติดตามระยะพักคลิป และวางแผนผลิตคลิปจัดอันดับ 5 อันดับสำหรับทีมงานผลิตคอนเทนต์',
        'นโยบายความเป็นส่วนตัวฉบับนี้อธิบายประเภทข้อมูลที่ระบบเข้าถึง โดยเฉพาะเมื่อคุณเชื่อมต่อบัญชี Google Drive ผ่านระบบ Google OAuth 2.0 รวมถึงแนวทางการใช้งานและการปกป้องข้อมูลของคุณ',
      ],
    },
    {
      id: 'google-data-accessed',
      number: '02',
      titleEn: 'Google Account & Drive Data We Access',
      titleTh: 'ข้อมูลบัญชี Google และ Google Drive ที่ระบบขอเข้าถึง',
      paragraphsEn: [
        'Using the workspace locally or with your team database does not require Google sign-in unless you choose to connect Google Drive features. When you sign in with Google, the Application requests only the specific OAuth scopes required for footage indexing and episode asset export:',
      ],
      paragraphsTh: [
        'คุณสามารถใช้งานคลังข้อมูลพื้นฐานได้โดยไม่จำเป็นต้องเชื่อมต่อ Google จนกว่าคุณจะกดใช้งานฟีเจอร์เชื่อมต่อ Google Drive ซึ่งระบบจะขอสิทธิ์ (OAuth Scopes) เท่าที่จำเป็นต่อการทำงานเท่านั้น ดังนี้:',
      ],
      scopes: [
        {
          scope: 'https://www.googleapis.com/auth/drive.readonly',
          accessLabel: 'Read-Only Folder & File Metadata',
          purposeEn:
            'Allows the app to list folders/video files you choose to scan, read file titles, durations, thumbnails, and Drive links into your footage catalog.',
          purposeTh:
            'ใช้สแกนอ่านรายชื่อไฟล์วิดีโอ ชื่อคลิป รูปปก และลิงก์ไฟล์จากโฟลเดอร์ Google Drive ที่คุณเลือกนำเข้าคลังฟุตเทจ (อ่านอย่างเดียว ไม่แก้ไขหรือลบไฟล์)',
        },
        {
          scope: 'https://www.googleapis.com/auth/drive.file',
          accessLabel: 'App-Created / User-Selected Files',
          purposeEn:
            'Allows the app to upload episode cover images, production assets, or downloaded footage clips solely into the Google Drive folders explicitly designated by you.',
          purposeTh:
            'ใช้สำหรับอัปโหลดภาพปกตอน ไฟล์งานประกอบ และคลิปฟุตเทจลงในโฟลเดอร์ Google Drive ที่คุณกำหนดหรือสร้างผ่านแอปพลิเคชันเท่านั้น',
        },
      ],
      bulletsEn: [
        'Basic Drive Profile Metadata: Display name, email address, and profile avatar retrieved from Google Drive About API strictly to show which account is currently connected.',
        'Workspace Production Records: Clip titles, tags, usage history, episode scripts, and category structures entered by your team.',
      ],
      bulletsTh: [
        'ข้อมูลโปรไฟล์พื้นฐานของ Drive: ชื่อที่แสดง อีเมล และรูปโปรไฟล์จาก Google Drive เพื่อแสดงสถานะบัญชีที่กำลังเชื่อมต่ออยู่เท่านั้น',
        'ข้อมูลการทำงานในระบบ: ชื่อคลิป หมวดหมู่ ประวัติการใช้งานฟุตเทจ และรายการตอนที่ทีมงานบันทึกไว้',
      ],
    },
    {
      id: 'limited-use',
      number: '03',
      titleEn: 'Google API Services User Data Policy (Limited Use)',
      titleTh: 'การปฏิบัติตามนโยบายข้อมูลผู้ใช้ Google API (Limited Use)',
      paragraphsEn: [
        'We strictly limit our handling of Google user data to delivering user-facing footage management and episode export features requested inside the Application.',
      ],
      paragraphsTh: [
        'เราจำกัดการใช้งานข้อมูลที่ได้รับจาก Google API ไว้เพื่อให้บริการฟังก์ชันจัดการคลังฟุตเทจและส่งออกไฟล์งานตามคำสั่งของผู้ใช้ภายในแอปพลิเคชันเท่านั้น',
      ],
      limitedUseNotice: {
        en: "Riang Rueang Lan's use and transfer to any other app of information received from Google APIs will adhere to Google API Services User Data Policy, including the Limited Use requirements.",
        th: 'การใช้งานและการส่งต่อข้อมูลที่ได้รับจาก Google APIs ของแอปพลิเคชัน เรียงเรื่องลั่น จะปฏิบัติตาม Google API Services User Data Policy รวมถึงข้อกำหนด Limited Use อย่างเคร่งครัด',
      },
      bulletsEn: [
        'We do NOT sell Google Drive data or user information to third parties.',
        'We do NOT use Google Workspace / Google Drive data for advertising, profiling, or training generalized AI/ML models.',
        'Human access to Google Drive tokens or metadata is restricted strictly to security maintenance or with explicit user consent for troubleshooting.',
      ],
      bulletsTh: [
        'ไม่มีการจำหน่าย แลกเปลี่ยน หรือเปิดเผยข้อมูล Google Drive ให้บุคคลภายนอก',
        'ไม่มีการนำข้อมูลจาก Google Drive ไปใช้เพื่อโฆษณา หรือนำไปฝึกสอนโมเดล AI/ML ใดๆ',
        'ไม่มีการเข้าถึงข้อมูลโดยบุคคล ยกเว้นกรณีผู้ใช้งานร้องขอความช่วยเหลือทางเทคนิคโดยตรงหรือเพื่อความปลอดภัยของระบบ',
      ],
    },
    {
      id: 'how-we-use',
      number: '04',
      titleEn: 'How We Use Information',
      titleTh: 'วัตถุประสงค์ในการนำข้อมูลไปใช้งาน',
      bulletsEn: [
        'Synchronize footage catalog records, cooldown timers, and Top-5 episode plans across authorized team devices via Supabase/Firebase.',
        'Index video metadata and Drive links from user-selected Google Drive folders to eliminate duplicate clips.',
        'Upload episode cover images, production assets, and social clips directly to the user-selected destination folders.',
        'Maintain persistent Drive OAuth connectivity (when server-side refresh is configured) so team sessions remain reliable without repeated sign-in prompts.',
      ],
      bulletsTh: [
        'ซิงก์รายการฟุตเทจ สถานะคูลดาวน์ และแผนการจัดอันดับ 5 อันดับข้ามอุปกรณ์ของทีมงานผ่านฐานข้อมูลของทีม (Supabase/Firebase)',
        'ดึงข้อมูลไฟล์วิดีโอและลิงก์จากโฟลเดอร์ Google Drive ที่คุณเลือก เพื่อช่วยจัดหมวดหมู่และตรวจสอบคลิปซ้ำ',
        'อัปโหลดภาพปกตอน ไฟล์งาน และคลิปเข้าสู่โฟลเดอร์ Google Drive ปลายทางที่คุณเลือกไว้',
        'ต่ออายุสิทธิ์การเชื่อมต่อ Google Drive อัตโนมัติ (เมื่อเปิดใช้งาน Server Refresh) เพื่อความต่อเนื่องในการทำงานของทีม',
      ],
    },
    {
      id: 'storage-security',
      number: '05',
      titleEn: 'Data Storage & Security Safeguards',
      titleTh: 'การจัดเก็บข้อมูลและมาตรการรักษาความปลอดภัย',
      paragraphsEn: [
        'All traffic between your browser, Vercel serverless endpoints, Supabase, and Google APIs is encrypted in transit using HTTPS/TLS.',
        'When server-side persistent Google Drive refresh is enabled, OAuth refresh tokens are encrypted at rest using AES-256-GCM before being stored in a restricted server-role-only database table (never exposed to public client queries).',
      ],
      paragraphsTh: [
        'การรับส่งข้อมูลทั้งหมดระหว่างเบราว์เซอร์ เซิร์ฟเวอร์ Vercel ฐานข้อมูล Supabase และ Google APIs ถูกเข้ารหัสระหว่างทางด้วย HTTPS/TLS ตลอดเวลา',
        'เมื่อเปิดใช้การเชื่อมต่อถาวร Refresh Token ของ Google OAuth จะถูกเข้ารหัสด้วย AES-256-GCM ก่อนจัดเก็บไว้ในตารางฝั่งเซิร์ฟเวอร์ที่จำกัดสิทธิ์เฉพาะ Service Role เท่านั้น',
      ],
    },
    {
      id: 'retention-deletion',
      number: '06',
      titleEn: 'Data Retention, Revocation & Deletion',
      titleTh: 'ระยะเวลาการจัดเก็บ การเพิกถอนสิทธิ์ และการลบข้อมูล',
      paragraphsEn: [
        'You retain full control over your Google account connection and workspace data at any time:',
      ],
      paragraphsTh: [
        'คุณสามารถควบคุม เพิกถอนสิทธิ์การเข้าถึง และขอลบข้อมูลได้ตลอดเวลาตามช่องทางดังนี้:',
      ],
      bulletsEn: [
        'In-App Disconnect: Open the Account & Google Drive modal and click Sign Out / Disconnect to immediately clear local tokens and revoke server-stored OAuth tokens.',
        'Google Account Permissions: Revoke access anytime via https://myaccount.google.com/permissions.',
        'Deletion Requests: Contact dramaeveryday222@gmail.com to request complete deletion of stored workspace records or OAuth metadata.',
      ],
      bulletsTh: [
        'ตัดการเชื่อมต่อในแอป: เปิดหน้าต่าง "จัดการบัญชี Google Drive & สิทธิ์ทีมงาน" แล้วกดออก เพื่อล้าง Token ในเบราว์เซอร์และเพิกถอน Token บนเซิร์ฟเวอร์ทันที',
        'เพิกถอนผ่านบัญชี Google: เข้าไปยกเลิกสิทธิ์แอปได้ตลอดเวลาที่ https://myaccount.google.com/permissions',
        'แจ้งขอลบข้อมูล: ส่งอีเมลแจ้งความประสงค์ลบข้อมูลทั้งหมดได้ที่ dramaeveryday222@gmail.com',
      ],
    },
    {
      id: 'contact',
      number: '07',
      titleEn: 'Changes & Contact Information',
      titleTh: 'การเปลี่ยนแปลงนโยบายและช่องทางติดต่อ',
      paragraphsEn: [
        'We may update this Privacy Policy from time to time to reflect improvements or legal requirements. Updates will be posted on this page with an updated effective date.',
        `If you have any questions regarding privacy, Google OAuth permissions, or data deletion, please contact us at ${'dramaeveryday222@gmail.com'}.`,
      ],
      paragraphsTh: [
        'เราอาจปรับปรุงนโยบายความเป็นส่วนตัวนี้เป็นครั้งคราวให้สอดคล้องกับการพัฒนาฟีเจอร์และข้อกำหนดที่เกี่ยวข้อง โดยจะแสดงวันที่อัปเดตล่าสุดไว้ด้านบนของหน้านี้เสมอ',
        'หากมีคำถามเกี่ยวกับความเป็นส่วนตัว สิทธิ์การเข้าถึง Google Drive หรือการลบข้อมูล กรุณาติดต่อที่ dramaeveryday222@gmail.com',
      ],
    },
  ],
};

export const TERMS_OF_SERVICE_DOC: LegalDocumentSpec = {
  kind: 'terms',
  path: '/terms',
  pageTitle: 'Terms of Service | เรียงเรื่องลั่น (Riang Rueang Lan)',
  kicker: 'LEGAL · TERMS OF SERVICE · /TERMS',
  headingEn: 'Terms of Service',
  headingTh: 'ข้อกำหนดการใช้งาน',
  subtitleEn:
    'Terms governing access to and use of the Riang Rueang Lan production workspace and its Google Drive integrations.',
  subtitleTh:
    'ข้อตกลงและเงื่อนไขในการใช้งานระบบจัดการคลังฟุตเทจ เรียงเรื่องลั่น และการเชื่อมต่อบริการภายนอก',
  effectiveDate: '2026-12-18',
  lastUpdated: '2026-12-18',
  sections: [
    {
      id: 'acceptance',
      number: '01',
      titleEn: 'Acceptance of Terms',
      titleTh: 'การยอมรับข้อกำหนดการใช้งาน',
      paragraphsEn: [
        'By accessing or using Riang Rueang Lan (https://riang-rueang-lan.vercel.app), including connecting your Google Drive or team database, you agree to be bound by these Terms of Service and our Privacy Policy (/privacy).',
      ],
      paragraphsTh: [
        'เมื่อคุณเข้าใช้งานระบบ เรียงเรื่องลั่น (https://riang-rueang-lan.vercel.app) รวมถึงการเชื่อมต่อบัญชี Google Drive หรือฐานข้อมูลของทีม ถือว่าคุณได้อ่าน เข้าใจ และยอมรับข้อกำหนดการใช้งานนี้ รวมถึงนโยบายความเป็นส่วนตัว (/privacy) แล้ว',
      ],
    },
    {
      id: 'service-scope',
      number: '02',
      titleEn: 'Scope of Service',
      titleTh: 'ขอบเขตการให้บริการ',
      paragraphsEn: [
        'Riang Rueang Lan provides workflow tools for organizing video footage catalogs, tracking clip cooldown rules, planning Top-5 ranking episodes, and syncing authorized media metadata with user-designated Google Drive folders and cloud databases.',
      ],
      paragraphsTh: [
        'เรียงเรื่องลั่น ให้บริการเครื่องมือจัดการคลังฟุตเทจ ระบบคำนวณเกณฑ์พักคลิป (Cooldown) ระบบวางแผนและเรียงลำดับคลิป 5 อันดับ รวมถึงการซิงก์ข้อมูลเมตาและการอัปโหลดไฟล์ไปยังโฟลเดอร์ Google Drive และฐานข้อมูลที่ทีมงานกำหนด',
      ],
    },
    {
      id: 'accounts-oauth',
      number: '03',
      titleEn: 'Team Access & Google Drive Authorization',
      titleTh: 'สิทธิ์ทีมงานและการอนุญาตเชื่อมต่อ Google Drive',
      bulletsEn: [
        'You are responsible for ensuring you have authorization to connect any Google Drive account, Supabase project, or third-party workspace linked inside the Application.',
        'You must safeguard workspace credentials, API keys, and shared access links within your production team.',
        'You may disconnect Google Drive authorization at any time through the Application or your Google Account settings.',
      ],
      bulletsTh: [
        'ผู้ใช้งานต้องเป็นผู้มีสิทธิ์อันชอบธรรมในการเชื่อมต่อบัญชี Google Drive โฟลเดอร์ หรือฐานข้อมูล Supabase/Firebase ที่นำมาใช้งานในระบบ',
        'ผู้ใช้งานมีหน้าที่ดูแลรักษาความลับของลิงก์เชิญ คีย์เชื่อมต่อ และสิทธิ์ระดับ Admin/Editor ภายในทีมของตนเอง',
        'คุณสามารถยกเลิกการเชื่อมต่อ Google Drive ได้ทุกเมื่อผ่านเมนูบัญชีในแอปหรือในการตั้งค่าบัญชี Google ของคุณ',
      ],
    },
    {
      id: 'content-ip',
      number: '04',
      titleEn: 'Ownership & User Content',
      titleTh: 'กรรมสิทธิ์ในข้อมูลและทรัพย์สินทางปัญญา',
      paragraphsEn: [
        'You and your team retain 100% ownership and intellectual property rights over all video footage, thumbnails, titles, episode scripts, and files stored in your Google Drive or synced databases. Riang Rueang Lan claims no ownership over your content.',
      ],
      paragraphsTh: [
        'ผู้ใช้งานและทีมงานยังคงเป็นเจ้าของกรรมสิทธิ์และลิขสิทธิ์โดยสมบูรณ์ในไฟล์วิดีโอ ภาพปก ชื่อเรื่อง สคริปต์ และข้อมูลทั้งหมดที่จัดเก็บอยู่ใน Google Drive หรือฐานข้อมูลของคุณ ระบบไม่ถือสิทธิ์ความเป็นเจ้าของเหนือเนื้อหาของคุณแต่อย่างใด',
      ],
    },
    {
      id: 'acceptable-use',
      number: '05',
      titleEn: 'Acceptable Use',
      titleTh: 'การใช้งานที่เหมาะสมและข้อจำกัด',
      bulletsEn: [
        'Do not use the Application to store, distribute, or automate access to unlawful content or violate Google API / third-party platform policies.',
        'Do not attempt to bypass access controls, extract encrypted credentials, or disrupt service availability.',
      ],
      bulletsTh: [
        'ห้ามนำระบบไปใช้ในการจัดเก็บหรือเผยแพร่เนื้อหาที่ผิดกฎหมาย หรือฝ่าฝืนข้อกำหนดการใช้งานของ Google API และแพลตฟอร์มที่เกี่ยวข้อง',
        'ห้ามเจาะระบบ หลีกเลี่ยงระบบควบคุมสิทธิ์ หรือกระทำการใดๆ ที่ส่งผลกระทบต่อเสถียรภาพของระบบ',
      ],
    },
    {
      id: 'availability-liability',
      number: '06',
      titleEn: 'Service Availability & Disclaimers',
      titleTh: 'ความพร้อมใช้งานและข้อจำกัดความรับผิด',
      paragraphsEn: [
        'The Application is provided on an "as-is" and "as-available" basis. While we follow best practices for cloud synchronization and data recovery, you remain responsible for maintaining independent backups of critical source media in Google Drive.',
      ],
      paragraphsTh: [
        'แอปพลิเคชันให้บริการตามสภาพที่เป็นอยู่ ("as-is" และ "as-available") แม้เราจะออกแบบระบบสำรองข้อมูลและการซิงก์ให้มีความเสถียรสูงสุด แต่ผู้ใช้งานควรดูแลสำรองไฟล์ต้นฉบับสำคัญบน Google Drive ของตนเองควบคู่กันเสมอ',
      ],
    },
    {
      id: 'contact',
      number: '07',
      titleEn: 'Termination & Contact',
      titleTh: 'การยุติการใช้งานและช่องทางติดต่อ',
      paragraphsEn: [
        'You may stop using the Application and revoke all connected permissions at any time. For legal inquiries, support, or account notices, contact dramaeveryday222@gmail.com.',
      ],
      paragraphsTh: [
        'คุณสามารถหยุดใช้งานระบบและเพิกถอนสิทธิ์การเชื่อมต่อทั้งหมดได้ตลอดเวลา หากต้องการสอบถามข้อมูลเพิ่มเติมหรือติดต่อผู้ดูแลระบบ กรุณาติดต่อที่ dramaeveryday222@gmail.com',
      ],
    },
  ],
};

export const LEGAL_DOCUMENTS: Record<LegalRouteKind, LegalDocumentSpec> = {
  privacy: PRIVACY_POLICY_DOC,
  terms: TERMS_OF_SERVICE_DOC,
};
