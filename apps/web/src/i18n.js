import { ref } from 'vue';

export const LOCALES = [
  { code: 'ko', label: '한국어' },
  { code: 'en', label: 'English' },
  { code: 'ja', label: '日本語' },
  { code: 'zh', label: '中文' },
];

function validLocale(v) {
  return LOCALES.some((l) => l.code === v) ? v : 'ko';
}

const storage = typeof localStorage !== 'undefined' ? localStorage : null;
export const locale = ref(validLocale(storage?.getItem('locale')));

export function setLocale(code) {
  if (!MESSAGES[code]) return;
  locale.value = code;
  storage?.setItem('locale', code);
  if (typeof document !== 'undefined') {
    document.documentElement.lang = code;
    document.title = t('home.title');
  }
}

export const MESSAGES = {
  ko: {
    banner: { demo: '데모 — 모든 데이터는 샘플입니다' },
    home: {
      title: '수출상담회 현장운영',
      hero: 'QR 출퇴근 · 바이어 영접 · 통역사 호출 · 상담 초안 — 행사 당일 흐름을 한 화면에서.',
      steps: ['스캔 화면에서 통역사 출근 스캔', '바이어 도착 스캔 → 통역사 호출', '통역 응답 → 현장 화면 타임라인 → 상담 초안'],
      cta: '시연 시작 — 스캔 화면',
      roles: {
        scan: ['스캔', '통역사 출퇴근 · 바이어 도착 · 셀러 상담 초안'],
        live: ['현장 화면', '출결 숫자 · 도착→상담 타임라인 · 명단·호출 관리'],
        interpreter: ['통역사', '호출 확인 · 응답 · 상담 시작'],
        badges: ['명찰 관리', 'QR 발급 · 인쇄'],
      },
    },
    scan: {
      title: '스캔',
      placeholder: '테스트용 명찰 ID 입력 (publicId 또는 QR JSON)',
      submit: '스캔 처리',
      cameraOn: '카메라 스캔 켜기',
      cameraOff: '카메라 끄기',
      cameraError: '카메라를 열 수 없습니다. 테스트 ID 입력을 사용하세요.',
    },
    desk: {
      title: '접수 데스크',
      modes: { check_in: '통역사 출근', check_out: '통역사 퇴근', buyer: '바이어 도착', seller: '셀러 상담' },
      checkin: '출근 처리', checkout: '퇴근 처리', late: '지각',
      buyerDone: '바이어 도착 — 호출 생성', calling: '호출 중',
      scannedAt: '스캔 시각', arrivedAt: '도착 시각',
      interpreter: '담당 통역사', seller: '셀러', slot: '슬롯',
      guide: {
        check_in: '통역사 명찰 QR을 스캔하세요. 출근 시각과 지각 여부가 기록됩니다.',
        check_out: '퇴근하는 통역사의 명찰 QR을 스캔하세요.',
        buyer: '도착한 바이어의 명찰 QR을 스캔하세요. 사전 매칭된 통역사가 호출됩니다.',
        seller: '상담 중인 셀러의 명찰 QR을 스캔하세요. 상담 초안이 자동으로 채워집니다.',
      },
      hints: {
        BADGE_NOT_FOUND: '등록되지 않은 명찰입니다. 명찰 관리에서 발급 상태를 확인하세요.',
        MATCH_NOT_FOUND: '사전 매칭이 없습니다. 운영 본부에서 매칭을 등록하세요.',
        INTERPRETER_ABSENT: '담당 통역사가 현장에 없습니다. 출근 처리 후 다시 스캔하세요.',
        DUPLICATE_ARRIVAL: '이미 도착 처리된 바이어입니다. 호출 상태를 확인하세요.',
        DUPLICATE_SCAN: '방금 스캔한 명찰입니다. 잠시 후 다시 스캔하세요.',
        INVALID_SEQUENCE: '출근 기록이 없습니다. 먼저 출근을 스캔하세요.',
        BADGE_INACTIVE: '비활성화된 명찰입니다. 명찰 관리에서 상태를 확인하세요.',
        WRONG_ROLE: '다른 역할의 명찰입니다. 올바른 명찰인지 확인하세요.',
        WRONG_EVENT: '다른 행사의 명찰입니다. 현재 행사 명찰인지 확인하세요.',
        INVALID_MODE: '지원하지 않는 스캔 모드입니다. 상단 모드를 확인하세요.',
      },
    },
    live: {
      title: '현장 화면', timeline: '타임라인', buyerArrivals: '바이어 도착',
      ev: { arrived: '도착', called: '호출', out: '퇴근' },
    },
    board: {
      title: '현장 사람 보드', interpreters: '통역사', buyers: '바이어 도착 큐',
      cols: { expected: '예정', arrived: '도착', late: '지각', out: '퇴근' },
      waiting: '도착 대기', arrivedMark: '도착',
      noMatch: '매칭 없음 — 운영 본부에서 매칭 등록 필요',
      noInterp: '통역사 미지정 — 매칭 정보 확인 필요',
      interpOut: '담당 통역사 미출근·퇴근 — 출근 처리 후 재스캔',
      empty: '없음',
    },
    ops: {
      title: '운영 본부 — 출결 현황',
      live: 'LIVE', polling: '폴링', connecting: '연결 중',
      stats: { checkedIn: '출근', late: '지각', checkedOut: '퇴근', absent: '미출근', total: '통역사 전체' },
      cols: { name: '이름', kind: '구분', time: '스캔 시각', status: '상태', corrected: '정정' },
      checkin: '출근', checkout: '퇴근', late: '지각', ok: '정상', corrected: '정정됨', edit: '정정',
      callsTitle: '호출 관리', noCalls: '호출이 없습니다.',
      callCols: { buyer: '바이어', interpreter: '통역사', slot: '슬롯', status: '상태' },
      cancel: '취소', callCancelled: '호출이 취소되었습니다.', recordFixed: '기록이 정정되었습니다.',
      editTitle: '기록 정정', scanTime: '스캔 시각', memo: '메모', save: '저장',
      callStatus: { waiting: '대기', calling: '호출 중', answered: '응답함', consulting: '상담 중', cancelled: '취소', done: '완료' },
    },
    monitor: {
      title: '호출 현황', empty: '대기 중인 호출이 없습니다.',
      live: 'LIVE', connecting: '연결 중',
      buyer: '바이어', interpreter: '통역사', seller: '셀러',
      status: { waiting: '대기', calling: '호출 중', answered: '응답함', consulting: '상담 중', cancelled: '취소됨', done: '완료' },
    },
    interpreter: {
      title: '통역사 응답 화면', select: '통역사 선택', pick: '선택하세요',
      none: '현재 호출이 없습니다.', buyer: '바이어',
      answer: '응답하기', answered: '응답했습니다.', startConsult: '상담 시작', cancel: '호출 취소', cancelled: '호출이 취소되었습니다.',
    },
    consult: {
      title: '상담 초안 — 셀러 QR 스캔',
      seller: '셀러', buyer: '바이어', interpreter: '통역사', callStatus: '호출 상태', memo: '상담 메모',
      save: '저장', saved: '저장되었습니다.',
    },
    badges: {
      title: '명찰 · QR 관리', print: '인쇄',
      role: { interpreter: '통역사', buyer: '바이어', seller: '셀러', staff: '운영' },
    },
    errors: {
      BADGE_NOT_FOUND: '등록되지 않은 명찰입니다.', BADGE_INACTIVE: '비활성화된 명찰입니다.',
      WRONG_EVENT: '다른 행사의 명찰입니다.', WRONG_ROLE: '명찰 역할이 맞지 않습니다.',
      INVALID_MODE: '지원하지 않는 스캔 모드입니다.', INVALID_SEQUENCE: '출근 기록이 없거나 이미 처리된 순서입니다.',
      DUPLICATE_SCAN: '방금 스캔한 명찰입니다. 잠시 후 다시 스캔하세요.', MATCH_NOT_FOUND: '사전 매칭 정보가 없습니다.',
      MATCH_DUPLICATE: '이미 매칭이 배정된 바이어입니다.', DUPLICATE_ARRIVAL: '이미 도착 처리된 바이어입니다.',
      INTERPRETER_ABSENT: '담당 통역사가 현장에 없습니다(미출근·퇴근).', CALL_NOT_FOUND: '호출 정보를 찾을 수 없습니다.',
      INVALID_TRANSITION: '허용되지 않는 호출 상태 변경입니다.', ALREADY_ANSWERED: '이미 응답 처리된 호출입니다.',
      CONSULT_NOT_STARTED: '아직 상담이 시작되지 않았습니다.', NOT_FOUND: '대상을 찾을 수 없습니다.',
      UNKNOWN: '알 수 없는 오류입니다.', INTERNAL: '서버 오류가 발생했습니다.',
    },
  },
  en: {
    banner: { demo: 'Demo — all data is sample' },
    home: {
      title: 'Export Meeting On-site Ops',
      hero: 'QR check-in/out · Buyer reception · Interpreter call · Consult draft — the whole event-day flow in one place.',
      steps: ['Scan interpreter check-in on the Scan screen', 'Buyer arrival scan → interpreter call', 'Answer → Live floor timeline → consult draft'],
      cta: 'Start demo — Scan',
      roles: {
        scan: ['Scan', 'Interpreter in/out · Buyer arrival · Seller draft'],
        live: ['Live Floor', 'Attendance counts · Arrival→consult timeline · Call control'],
        interpreter: ['Interpreter', 'See calls · Answer · Start consult'],
        badges: ['Badge Admin', 'Issue QR · Print'],
      },
    },
    scan: {
      title: 'Scan',
      placeholder: 'Enter test badge ID (publicId or QR JSON)',
      submit: 'Process scan',
      cameraOn: 'Enable camera scan',
      cameraOff: 'Stop camera',
      cameraError: 'Camera unavailable. Use test ID input.',
    },
    desk: {
      title: 'Reception Desk',
      modes: { check_in: 'Interpreter check-in', check_out: 'Interpreter check-out', buyer: 'Buyer arrival', seller: 'Seller consult' },
      checkin: 'Checked in', checkout: 'Checked out', late: 'Late',
      buyerDone: 'Buyer arrived — call created', calling: 'Calling',
      scannedAt: 'Scanned at', arrivedAt: 'Arrived at',
      interpreter: 'Assigned interpreter', seller: 'Seller', slot: 'Slot',
      guide: {
        check_in: "Scan the interpreter's badge QR. Check-in time and lateness are recorded.",
        check_out: "Scan the badge QR of an interpreter leaving the venue.",
        buyer: "Scan the arriving buyer's badge QR. The pre-matched interpreter is called.",
        seller: "Scan the seller's badge QR during a consultation. The draft is auto-filled.",
      },
      hints: {
        BADGE_NOT_FOUND: 'Badge not registered. Check issue status in Badge Admin.',
        MATCH_NOT_FOUND: 'No pre-match. Register a match in Ops HQ.',
        INTERPRETER_ABSENT: 'Assigned interpreter is off-site. Scan check-in first, then retry.',
        DUPLICATE_ARRIVAL: 'Buyer already arrived. Check call status.',
        DUPLICATE_SCAN: 'Badge just scanned. Try again shortly.',
        INVALID_SEQUENCE: 'No check-in record. Scan check-in first.',
        BADGE_INACTIVE: 'Badge is inactive. Check status in Badge Admin.',
        WRONG_ROLE: 'Badge has a different role. Check the badge.',
        WRONG_EVENT: 'Badge belongs to another event. Check the current event.',
        INVALID_MODE: 'Unsupported scan mode. Check the mode selector.',
      },
    },
    live: {
      title: 'Live Floor', timeline: 'Timeline', buyerArrivals: 'Buyer arrivals',
      ev: { arrived: 'arrived', called: 'called', out: 'checked out' },
    },
    board: {
      title: 'People Board', interpreters: 'Interpreters', buyers: 'Buyer Arrival Queue',
      cols: { expected: 'Expected', arrived: 'Arrived', late: 'Late', out: 'Out' },
      waiting: 'Waiting', arrivedMark: 'Arrived',
      noMatch: 'No match — register match in Ops HQ',
      noInterp: 'No interpreter assigned — check match info',
      interpOut: 'Interpreter not on-site — rescan after check-in',
      empty: 'None',
    },
    ops: {
      title: 'Ops HQ — Attendance',
      live: 'LIVE', polling: 'Polling', connecting: 'Connecting',
      stats: { checkedIn: 'Checked in', late: 'Late', checkedOut: 'Checked out', absent: 'Absent', total: 'Interpreters' },
      cols: { name: 'Name', kind: 'Type', time: 'Scanned at', status: 'Status', corrected: 'Corrected' },
      checkin: 'In', checkout: 'Out', late: 'Late', ok: 'On time', corrected: 'Corrected', edit: 'Edit',
      callsTitle: 'Call control', noCalls: 'No calls.',
      callCols: { buyer: 'Buyer', interpreter: 'Interpreter', slot: 'Slot', status: 'Status' },
      cancel: 'Cancel', callCancelled: 'Call cancelled.', recordFixed: 'Record corrected.',
      editTitle: 'Correct record', scanTime: 'Scanned at', memo: 'Note', save: 'Save',
      callStatus: { waiting: 'Waiting', calling: 'Calling', answered: 'Answered', consulting: 'Consulting', cancelled: 'Cancelled', done: 'Done' },
    },
    monitor: {
      title: 'Call Status', empty: 'No pending calls.',
      live: 'LIVE', connecting: 'Connecting',
      buyer: 'Buyer', interpreter: 'Interpreter', seller: 'Seller',
      status: { waiting: 'Waiting', calling: 'Calling', answered: 'Answered', consulting: 'Consulting', cancelled: 'Cancelled', done: 'Done' },
    },
    interpreter: {
      title: 'Interpreter response', select: 'Select interpreter', pick: 'Choose one',
      none: 'No calls right now.', buyer: 'Buyer',
      answer: 'Answer', answered: 'Answered.', startConsult: 'Start consult', cancel: 'Cancel call', cancelled: 'Call cancelled.',
    },
    consult: {
      title: 'Consult draft — Seller QR scan',
      seller: 'Seller', buyer: 'Buyer', interpreter: 'Interpreter', callStatus: 'Call status', memo: 'Consult memo',
      save: 'Save', saved: 'Saved.',
    },
    badges: {
      title: 'Badges · QR', print: 'Print',
      role: { interpreter: 'Interpreter', buyer: 'Buyer', seller: 'Seller', staff: 'Staff' },
    },
    errors: {
      BADGE_NOT_FOUND: 'Badge not registered.', BADGE_INACTIVE: 'Badge is inactive.',
      WRONG_EVENT: 'Badge belongs to a different event.', WRONG_ROLE: 'Wrong badge role.',
      INVALID_MODE: 'Unsupported scan mode.', INVALID_SEQUENCE: 'No check-in record or already processed.',
      DUPLICATE_SCAN: 'Badge just scanned. Try again shortly.', MATCH_NOT_FOUND: 'No pre-match info found.',
      MATCH_DUPLICATE: 'Buyer already matched.', DUPLICATE_ARRIVAL: 'Buyer already checked in.',
      INTERPRETER_ABSENT: 'Assigned interpreter is not on-site (absent/checked out).', CALL_NOT_FOUND: 'Call not found.',
      INVALID_TRANSITION: 'Call status change not allowed.', ALREADY_ANSWERED: 'Call already answered.',
      CONSULT_NOT_STARTED: 'Consult has not started yet.', NOT_FOUND: 'Not found.',
      UNKNOWN: 'Unknown error.', INTERNAL: 'Server error.',
    },
  },
  ja: {
    banner: { demo: 'デモ — すべてのデータはサンプルです' },
    home: {
      title: '輸出商談会 現場運営',
      hero: 'QR出退勤・バイヤーお出迎え・通訳呼出・商談下書き — 当日の流れを一画面で。',
      steps: ['スキャン画面で通訳の出勤スキャン', 'バイヤー到着スキャン → 通訳呼出', '通訳応答 → 現場画面タイムライン → 商談下書き'],
      cta: 'デモ開始 — スキャン画面',
      roles: {
        scan: ['スキャン', '通訳出退勤・バイヤー到着・セラー商談下書き'],
        live: ['現場画面', '出欠数・到着→商談タイムライン・呼出管理'],
        interpreter: ['通訳', '呼出確認・応答・商談開始'],
        badges: ['名札管理', 'QR発行・印刷'],
      },
    },
    scan: {
      title: 'スキャン',
      placeholder: 'テスト用名札IDを入力 (publicId または QR JSON)',
      submit: 'スキャン処理',
      cameraOn: 'カメラスキャン開始',
      cameraOff: 'カメラ停止',
      cameraError: 'カメラを開けません。テストID入力をご利用ください。',
    },
    desk: {
      title: '受付デスク',
      modes: { check_in: '通訳 出勤', check_out: '通訳 退勤', buyer: 'バイヤー到着', seller: 'セラー商談' },
      checkin: '出勤処理', checkout: '退勤処理', late: '遅刻',
      buyerDone: 'バイヤー到着 — 呼出生成', calling: '呼出中',
      scannedAt: 'スキャン時刻', arrivedAt: '到着時刻',
      interpreter: '担当通訳', seller: 'セラー', slot: 'スロット',
      guide: {
        check_in: '通訳の名札QRをスキャンしてください。出勤時刻と遅刻が記録されます。',
        check_out: '退勤する通訳の名札QRをスキャンしてください。',
        buyer: '到着したバイヤーの名札QRをスキャンしてください。事前マッチングした通訳が呼び出されます。',
        seller: '商談中のセラーの名札QRをスキャンしてください。商談下書きが自動入力されます。',
      },
      hints: {
        BADGE_NOT_FOUND: '未登録の名札です。名札管理で発行状態を確認してください。',
        MATCH_NOT_FOUND: '事前マッチングがありません。運営本部でマッチングを登録してください。',
        INTERPRETER_ABSENT: '担当通訳が現場にいません。出勤処理後に再スキャンしてください。',
        DUPLICATE_ARRIVAL: 'すでに到着処理済みのバイヤーです。呼出状態を確認してください。',
        DUPLICATE_SCAN: '直前にスキャンした名札です。しばらくしてから再スキャンしてください。',
        INVALID_SEQUENCE: '出勤記録がありません。先に出勤をスキャンしてください。',
        BADGE_INACTIVE: '無効化された名札です。名札管理で状態を確認してください。',
        WRONG_ROLE: '別の役割の名札です。名札を確認してください。',
        WRONG_EVENT: '別のイベントの名札です。現在のイベントを確認してください。',
        INVALID_MODE: '未対応のスキャンモードです。上部のモードを確認してください。',
      },
    },
    live: {
      title: '現場画面', timeline: 'タイムライン', buyerArrivals: 'バイヤー到着',
      ev: { arrived: '到着', called: '呼出', out: '退勤' },
    },
    board: {
      title: '現場人員ボード', interpreters: '通訳', buyers: 'バイヤー到着キュー',
      cols: { expected: '予定', arrived: '到着', late: '遅刻', out: '退勤' },
      waiting: '到着待ち', arrivedMark: '到着',
      noMatch: 'マッチングなし — 運営本部で登録が必要',
      noInterp: '通訳 未割当 — マッチング情報の確認が必要',
      interpOut: '担当通訳 未出勤・退勤 — 出勤処理後に再スキャン',
      empty: 'なし',
    },
    ops: {
      title: '運営本部 — 出欠状況',
      live: 'LIVE', polling: 'ポーリング', connecting: '接続中',
      stats: { checkedIn: '出勤', late: '遅刻', checkedOut: '退勤', absent: '未出勤', total: '通訳 全体' },
      cols: { name: '名前', kind: '区分', time: 'スキャン時刻', status: '状態', corrected: '修正' },
      checkin: '出勤', checkout: '退勤', late: '遅刻', ok: '正常', corrected: '修正済み', edit: '修正',
      callsTitle: '呼出管理', noCalls: '呼出はありません。',
      callCols: { buyer: 'バイヤー', interpreter: '通訳', slot: 'スロット', status: '状態' },
      cancel: 'キャンセル', callCancelled: '呼出をキャンセルしました。', recordFixed: '記録を修正しました。',
      editTitle: '記録修正', scanTime: 'スキャン時刻', memo: 'メモ', save: '保存',
      callStatus: { waiting: '待機', calling: '呼出中', answered: '応答済み', consulting: '商談中', cancelled: 'キャンセル', done: '完了' },
    },
    monitor: {
      title: '呼出状況', empty: '待機中の呼出はありません。',
      live: 'LIVE', connecting: '接続中',
      buyer: 'バイヤー', interpreter: '通訳', seller: 'セラー',
      status: { waiting: '待機', calling: '呼出中', answered: '応答済み', consulting: '商談中', cancelled: 'キャンセル', done: '完了' },
    },
    interpreter: {
      title: '通訳 応答画面', select: '通訳を選択', pick: '選択してください',
      none: '現在の呼出はありません。', buyer: 'バイヤー',
      answer: '応答する', answered: '応答しました。', startConsult: '商談開始', cancel: '呼出キャンセル', cancelled: '呼出をキャンセルしました。',
    },
    consult: {
      title: '商談下書き — セラーQRスキャン',
      seller: 'セラー', buyer: 'バイヤー', interpreter: '通訳', callStatus: '呼出状態', memo: '商談メモ',
      save: '保存', saved: '保存しました。',
    },
    badges: {
      title: '名札 · QR管理', print: '印刷',
      role: { interpreter: '通訳', buyer: 'バイヤー', seller: 'セラー', staff: '運営' },
    },
    errors: {
      BADGE_NOT_FOUND: '登録されていない名札です。', BADGE_INACTIVE: '無効化された名札です。',
      WRONG_EVENT: '別のイベントの名札です。', WRONG_ROLE: '名札のロールが合いません。',
      INVALID_MODE: '対応していないスキャンモードです。', INVALID_SEQUENCE: '出勤記録がないか、処理済みの順序です。',
      DUPLICATE_SCAN: '直前にスキャンした名札です。しばらくしてから再度スキャンしてください。', MATCH_NOT_FOUND: '事前マッチング情報がありません。',
      MATCH_DUPLICATE: 'すでにマッチング済みのバイヤーです。', DUPLICATE_ARRIVAL: 'すでに到着処理済みのバイヤーです。',
      INTERPRETER_ABSENT: '担当通訳が現場にいません（未出勤・退勤）。', CALL_NOT_FOUND: '呼出情報が見つかりません。',
      INVALID_TRANSITION: '許可されていない呼出状態変更です。', ALREADY_ANSWERED: 'すでに応答済みの呼出です。',
      CONSULT_NOT_STARTED: 'まだ商談が開始されていません。', NOT_FOUND: '対象が見つかりません。',
      UNKNOWN: '不明なエラーです。', INTERNAL: 'サーバーエラーが発生しました。',
    },
  },
  zh: {
    banner: { demo: '演示 — 所有数据均为示例' },
    home: {
      title: '出口洽谈会现场运营',
      hero: 'QR考勤 · 买家接待 · 口译呼叫 · 洽谈草稿 — 当天流程一屏搞定。',
      steps: ['在扫描界面扫描口译签到', '买家到达扫描 → 呼叫口译', '口译应答 → 现场画面时间线 → 洽谈草稿'],
      cta: '开始演示 — 扫描界面',
      roles: {
        scan: ['扫描', '口译考勤 · 买家到达 · 卖家洽谈草稿'],
        live: ['现场画面', '考勤数字 · 到达→洽谈时间线 · 呼叫管理'],
        interpreter: ['口译员', '查看呼叫 · 应答 · 开始洽谈'],
        badges: ['名牌管理', 'QR签发 · 打印'],
      },
    },
    scan: {
      title: '扫描',
      placeholder: '输入测试名牌ID (publicId 或 QR JSON)',
      submit: '处理扫描',
      cameraOn: '开启摄像头扫描',
      cameraOff: '关闭摄像头',
      cameraError: '无法打开摄像头。请使用测试ID输入。',
    },
    desk: {
      title: '接待台',
      modes: { check_in: '口译签到', check_out: '口译签退', buyer: '买家到达', seller: '卖家洽谈' },
      checkin: '签到完成', checkout: '签退完成', late: '迟到',
      buyerDone: '买家到达 — 已生成呼叫', calling: '呼叫中',
      scannedAt: '扫描时间', arrivedAt: '到达时间',
      interpreter: '负责口译', seller: '卖家', slot: '展位',
      guide: {
        check_in: '扫描口译员名牌QR。记录签到时间及是否迟到。',
        check_out: '扫描离场口译员的名牌QR。',
        buyer: '扫描到场买家的名牌QR。将呼叫预先匹配的口译员。',
        seller: '扫描洽谈中卖家的名牌QR。洽谈草稿将自动填写。',
      },
      hints: {
        BADGE_NOT_FOUND: '名牌未注册。请在名牌管理中确认签发状态。',
        MATCH_NOT_FOUND: '无预先匹配。请在运营本部登记匹配。',
        INTERPRETER_ABSENT: '负责口译不在现场。请先签到后再扫描。',
        DUPLICATE_ARRIVAL: '该买家已完成到达登记。请确认呼叫状态。',
        DUPLICATE_SCAN: '刚刚扫描过该名牌。请稍后再扫。',
        INVALID_SEQUENCE: '无签到记录。请先扫描签到。',
        BADGE_INACTIVE: '名牌已停用。请在名牌管理中确认状态。',
        WRONG_ROLE: '名牌角色不符。请确认名牌。',
        WRONG_EVENT: '名牌属于其他活动。请确认当前活动。',
        INVALID_MODE: '不支持的扫描模式。请确认上方模式。',
      },
    },
    live: {
      title: '现场画面', timeline: '时间线', buyerArrivals: '买家到达',
      ev: { arrived: '到达', called: '呼叫', out: '签退' },
    },
    board: {
      title: '现场人员看板', interpreters: '口译', buyers: '买家到达队列',
      cols: { expected: '预计', arrived: '到达', late: '迟到', out: '签退' },
      waiting: '等待到达', arrivedMark: '到达',
      noMatch: '无匹配 — 需在运营本部登记',
      noInterp: '未分配口译 — 需确认匹配信息',
      interpOut: '负责口译未签到或已签退 — 签到后重新扫描',
      empty: '无',
    },
    ops: {
      title: '运营本部 — 考勤看板',
      live: 'LIVE', polling: '轮询', connecting: '连接中',
      stats: { checkedIn: '已签到', late: '迟到', checkedOut: '已签退', absent: '未签到', total: '口译总数' },
      cols: { name: '姓名', kind: '类型', time: '扫描时间', status: '状态', corrected: '修正' },
      checkin: '签到', checkout: '签退', late: '迟到', ok: '正常', corrected: '已修正', edit: '修正',
      callsTitle: '呼叫管理', noCalls: '暂无呼叫。',
      callCols: { buyer: '买家', interpreter: '口译', slot: '展位', status: '状态' },
      cancel: '取消', callCancelled: '呼叫已取消。', recordFixed: '记录已修正。',
      editTitle: '修正记录', scanTime: '扫描时间', memo: '备注', save: '保存',
      callStatus: { waiting: '等待', calling: '呼叫中', answered: '已应答', consulting: '洽谈中', cancelled: '已取消', done: '完成' },
    },
    monitor: {
      title: '呼叫状态', empty: '暂无待处理呼叫。',
      live: 'LIVE', connecting: '连接中',
      buyer: '买家', interpreter: '口译', seller: '卖家',
      status: { waiting: '等待', calling: '呼叫中', answered: '已应答', consulting: '洽谈中', cancelled: '已取消', done: '完成' },
    },
    interpreter: {
      title: '口译应答界面', select: '选择口译员', pick: '请选择',
      none: '当前没有呼叫。', buyer: '买家',
      answer: '应答', answered: '已应答。', startConsult: '开始洽谈', cancel: '取消呼叫', cancelled: '呼叫已取消。',
    },
    consult: {
      title: '洽谈草稿 — 卖家QR扫描',
      seller: '卖家', buyer: '买家', interpreter: '口译', callStatus: '呼叫状态', memo: '洽谈备注',
      save: '保存', saved: '已保存。',
    },
    badges: {
      title: '名牌 · QR管理', print: '打印',
      role: { interpreter: '口译', buyer: '买家', seller: '卖家', staff: '运营' },
    },
    errors: {
      BADGE_NOT_FOUND: '名牌未注册。', BADGE_INACTIVE: '名牌已停用。',
      WRONG_EVENT: '其他活动的名牌。', WRONG_ROLE: '名牌角色不符。',
      INVALID_MODE: '不支持的扫描模式。', INVALID_SEQUENCE: '无签到记录或顺序已处理。',
      DUPLICATE_SCAN: '刚刚扫描过该名牌，请稍后再扫。', MATCH_NOT_FOUND: '无预先匹配信息。',
      MATCH_DUPLICATE: '该买家已完成匹配。', DUPLICATE_ARRIVAL: '该买家已完成到达登记。',
      INTERPRETER_ABSENT: '负责口译不在现场（未签到/已签退）。', CALL_NOT_FOUND: '找不到呼叫信息。',
      INVALID_TRANSITION: '不允许的呼叫状态变更。', ALREADY_ANSWERED: '呼叫已应答。',
      CONSULT_NOT_STARTED: '洽谈尚未开始。', NOT_FOUND: '找不到对象。',
      UNKNOWN: '未知错误。', INTERNAL: '服务器错误。',
    },
  },
};

export function t(path) {
  if (typeof path !== 'string') return path ?? '';
  const parts = path.replace(/\[(\d+)\]/g, '.$1').split('.');
  let cur = MESSAGES[locale.value];
  for (const p of parts) cur = cur?.[p];
  if (cur === undefined && locale.value !== 'ko') {
    cur = MESSAGES.ko;
    for (const p of parts) cur = cur?.[p];
  }
  return cur ?? path;
}

export function tx(path, fallback) {
  const v = t(path);
  return v === path ? fallback : v;
}

if (typeof document !== 'undefined') {
  document.documentElement.lang = locale.value;
  document.title = t('home.title');
}
