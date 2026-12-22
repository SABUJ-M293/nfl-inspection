import { DefectCategory, FloorConfig, FloorId, InspectorSlotId } from '../types/inspection';

export const FACTORY_INFO = {
  nameEn: 'Northern Fashions Ltd.',
  nameBn: 'নর্দান ফ্যাশনস লি.',
  subtitleEn: 'Sewing Quality Inspection & DHU Monitoring System',
  subtitleBn: 'সুইং কোয়ালিটি ইন্সপেকশন ও DHU মনিটরিং সিস্টেম',
} as const;

export const HOURS_LABELS = [
  '1st',
  '2nd',
  '3rd',
  '4th',
  '5th',
  '6th',
  '7th',
  '8th',
  '9th',
  '10th',
] as const;

export const HOUR_COUNT = 10;

export const FLOORS: FloorConfig[] = [
  {
    id: 'sewing-01',
    nameEn: 'Sewing-01',
    nameBn: 'সুইং-১',
    shortName: 'Sewing-01 (A–I)',
    lines: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'],
  },
  {
    id: 'sewing-02',
    nameEn: 'Sewing-02',
    nameBn: 'সুইং-২',
    shortName: 'Sewing-02 (J–R)',
    lines: ['J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R'],
  },
  {
    id: 'sewing-03',
    nameEn: 'Sewing-03',
    nameBn: 'সুইং-৩',
    shortName: 'Sewing-03 (S–ZA1)',
    lines: ['S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', 'ZA1'],
  },
];

export const FLOOR_BY_ID: Record<FloorId, FloorConfig> = {
  'sewing-01': FLOORS[0],
  'sewing-02': FLOORS[1],
  'sewing-03': FLOORS[2],
};

export const INSPECTOR_SLOTS: InspectorSlotId[] = [
  'inspector-1',
  'inspector-2',
  'inspector-3',
];

/**
 * All 23 exact defect categories from the Northern Fashions Ltd. inspection sheet.
 */
export const DEFECT_CATEGORIES: DefectCategory[] = [
  { id: 'broken_stitch', labelEn: 'Broken Stitch', labelBn: 'ব্রোকেন স্টিচ', group: 'stitch' },
  { id: 'skip_stitch', labelEn: 'Skip Stitch', labelBn: 'স্কিপ স্টিচ', group: 'stitch' },
  { id: 'open_seam', labelEn: 'Open Seam', labelBn: 'ওপেন সিম', group: 'stitch' },
  { id: 'uncut_thread', labelEn: 'Un cut Thread', labelBn: 'আনকাট থ্রেড', group: 'finishing' },
  { id: 'part_up_down', labelEn: 'Part Up Down / Uneven', labelBn: 'পার্ট আপ-ডাউন / আনইভেন', group: 'assembly' },
  { id: 'pleat', labelEn: 'Pleat', labelBn: 'প্লিট', group: 'assembly' },
  { id: 'button_problem', labelEn: 'Button Problem', labelBn: 'বাটন প্রবলেম', group: 'assembly' },
  { id: 'label_missing', labelEn: 'Label Missing / Mistake', labelBn: 'লেবেল মিসিং / মিস্টেক', group: 'assembly' },
  { id: 'chap_tuck_missing', labelEn: 'Chap Tuck Missing', labelBn: 'চাপ টাক মিসিং', group: 'stitch' },
  { id: 'number_mistake_shading', labelEn: 'Number Mistake / Shading', labelBn: 'নাম্বার মিস্টেক / শেডিং', group: 'material' },
  { id: 'puckering_roping', labelEn: 'Puckering / Roping', labelBn: 'পাকারিং / রোপিং', group: 'stitch' },
  { id: 'raw_edge', labelEn: 'Raw Edge (Rowedge)', labelBn: 'র-এজ (Rowedge)', group: 'stitch' },
  { id: 'sewing_rejection', labelEn: 'Sewing Rejection', labelBn: 'সুইং রিজেকশন', group: 'stitch' },
  { id: 'needle_cut', labelEn: 'Needle Cut', labelBn: 'নিডেল কাট', group: 'stitch' },
  { id: 'sewing_others', labelEn: 'Sewing Others', labelBn: 'সুইং আদার্স', group: 'stitch' },
  { id: 'fabric_problem', labelEn: 'Fabric Problem', labelBn: 'ফেব্রিক প্রবলেম', group: 'material' },
  { id: 'cutting_problem', labelEn: 'Cutting Problem', labelBn: 'কাটিং প্রবলেম', group: 'material' },
  { id: 'print_emb_problem', labelEn: 'Print / Emb Problem', labelBn: 'প্রিন্ট / এমব্রয়ডারি প্রবলেম', group: 'material' },
  { id: 'dirty_spot', labelEn: 'Dirty Spot', labelBn: 'ডার্টি স্পট', group: 'finishing' },
  { id: 'oil_spot', labelEn: 'Oil Spot', labelBn: 'অয়েল স্পট', group: 'finishing' },
  { id: 'poor_shape', labelEn: 'Poor Shape', labelBn: 'পুওর শেপ', group: 'assembly' },
  { id: 'poor_iron', labelEn: 'Poor Iron', labelBn: 'পুওর আয়রন', group: 'finishing' },
  { id: 'others', labelEn: 'Others', labelBn: 'অন্যান্য', group: 'finishing' },
];

export function getFloorForLine(line: string): FloorId {
  for (const floor of FLOORS) {
    if (floor.lines.includes(line)) {
      return floor.id;
    }
  }
  return 'sewing-01';
}

export function buildRecordKey(
  date: string,
  floorId: FloorId,
  line: string,
  inspectionType: 'end-line' | 'in-line'
): string {
  return `${date}__${floorId}__${line}__${inspectionType}`;
}
