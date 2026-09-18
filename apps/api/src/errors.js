export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const err = {
  badgeNotFound: () => new ApiError(404, 'BADGE_NOT_FOUND', '등록되지 않은 명찰입니다.'),
  badgeInactive: () => new ApiError(400, 'BADGE_INACTIVE', '비활성화된 명찰입니다.'),
  wrongEvent: () => new ApiError(400, 'WRONG_EVENT', '다른 행사의 명찰입니다.'),
  wrongRole: (role) => new ApiError(400, 'WRONG_ROLE', `${role} 명찰이 아닙니다.`),
  invalidMode: () => new ApiError(400, 'INVALID_MODE', '지원하지 않는 스캔 모드입니다.'),
  invalidSequence: () => new ApiError(400, 'INVALID_SEQUENCE', '출근 기록이 없거나 이미 처리된 순서입니다.'),
  duplicateScan: () => new ApiError(400, 'DUPLICATE_SCAN', '방금 스캔한 명찰입니다. 잠시 후 다시 스캔하세요.'),
  matchNotFound: () => new ApiError(400, 'MATCH_NOT_FOUND', '사전 매칭 정보가 없습니다.'),
  matchDuplicate: () => new ApiError(400, 'MATCH_DUPLICATE', '이미 매칭이 배정된 바이어입니다.'),
  duplicateArrival: () => new ApiError(400, 'DUPLICATE_ARRIVAL', '이미 도착 처리된 바이어입니다.'),
  interpreterAbsent: () => new ApiError(400, 'INTERPRETER_ABSENT', '담당 통역사가 현장에 없습니다(미출근·퇴근).'),
  callNotFound: () => new ApiError(404, 'CALL_NOT_FOUND', '호출 정보를 찾을 수 없습니다.'),
  invalidTransition: () => new ApiError(400, 'INVALID_TRANSITION', '허용되지 않는 호출 상태 변경입니다.'),
  alreadyAnswered: () => new ApiError(400, 'ALREADY_ANSWERED', '이미 응답 처리된 호출입니다.'),
  consultNotStarted: () => new ApiError(400, 'CONSULT_NOT_STARTED', '아직 상담이 시작되지 않았습니다.'),
  notFound: () => new ApiError(404, 'NOT_FOUND', '대상을 찾을 수 없습니다.'),
  demoDisabled: () => new ApiError(403, 'DEMO_DISABLED', '자동 시연이 비활성화된 환경입니다.'),
};

export function errorHandler(e, _req, res, _next) {
  if (e instanceof ApiError) {
    return res.status(e.status).json({ error: { code: e.code, message: e.message } });
  }
  console.error(e);
  res.status(500).json({ error: { code: 'INTERNAL', message: '서버 오류가 발생했습니다.' } });
}
