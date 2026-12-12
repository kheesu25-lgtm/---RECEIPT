# receipt cut 작업 규칙

- 코드를 둘 곳은 [docs/IMPLEMENTATION.md](docs/IMPLEMENTATION.md)의 기준을 따른다. 같이 바뀌는 코드는 같은 화면에 두고, 화면 없이 검증할 수 있는 규칙은 `src/domain`으로, 여러 화면이 쓰는 저장 처리는 공용 파일로 뺀다.
- `App.tsx`를 고칠 때는 "화면을 연결하는 변경인가, 화면 안에서 처리할 동작인가"를 먼저 확인한다.
- 기능을 더하거나 바꾸면 같은 작업에서 `docs/PRD.md`(화면별 역할과 진입·복귀 경로 포함)에 반영한다.
