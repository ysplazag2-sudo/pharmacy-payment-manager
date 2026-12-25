/**
 * 1. CONSTANTS & INITIAL DEFAULT SUPPLIERS
 * - 도매상: 지오팜, 지오영경동, 백제약품, 동원약품 (카드 27일)
 *          경동사 (카드 15일), 마루약품 (현금 말일)
 * - 일반약 직거래처: 동국제약, 동화약품, 제일약품, 한풍제약, 진양제약 (카드 27일)
 * - 기타 일반약·부외품: 삼상약품, 노보핀, 본초팜 (현금 말일)
 */
export const STORAGE_KEYS = {
  SUPPLIERS: 'pharmacy_pay_suppliers_v1',
  RECORDS: 'pharmacy_pay_records_v1',
  SAVED_SNAPSHOT: 'pharmacy_pay_saved_snapshot_v1',
  PREFS: 'pharmacy_pay_prefs_v1'
};

export const CATEGORIES = ['도매상', '일반약 직거래처', '기타 일반약·부외품'];

export const DEFAULT_SUPPLIERS = [
  // 도매상
  { id: 'sup_jiopharm', name: '지오팜', category: '도매상', method: 'card', payDay: 27 },
  { id: 'sup_geo_kd', name: '지오영경동', category: '도매상', method: 'card', payDay: 27 },
  { id: 'sup_baekje', name: '백제약품', category: '도매상', method: 'card', payDay: 27 },
  { id: 'sup_dongwon', name: '동원약품', category: '도매상', method: 'card', payDay: 27 },
  { id: 'sup_kyungdong', name: '경동사', category: '도매상', method: 'card', payDay: 15 },
  { id: 'sup_maru', name: '마루약품', category: '도매상', method: 'cash', payDay: 'last' },
  // 일반약 직거래처
  { id: 'sup_dongkook', name: '동국제약', category: '일반약 직거래처', method: 'card', payDay: 27 },
  { id: 'sup_dongwha', name: '동화약품', category: '일반약 직거래처', method: 'card', payDay: 27 },
  { id: 'sup_jeil', name: '제일약품', category: '일반약 직거래처', method: 'card', payDay: 27 },
  { id: 'sup_hanpoong', name: '한풍제약', category: '일반약 직거래처', method: 'card', payDay: 27 },
  { id: 'sup_jinyang', name: '진양제약', category: '일반약 직거래처', method: 'card', payDay: 27 },
  // 기타 일반약·부외품
  { id: 'sup_samsang', name: '삼상약품', category: '기타 일반약·부외품', method: 'cash', payDay: 'last' },
  { id: 'sup_novopin', name: '노보핀', category: '기타 일반약·부외품', method: 'cash', payDay: 'last' },
  { id: 'sup_boncho', name: '본초팜', category: '기타 일반약·부외품', method: 'cash', payDay: 'last' }
];
