# Chat Security Specification (Class 5M: Общий чат + Личка с устазами + Объявления)

## 1. Data Invariants
1. **Zero Email / Phone Requirement**: Every participant uses Firebase Anonymous Authentication (`request.auth != null`) paired with either an individual student account password (`student_sessions/{uid}`) or the Ustaz password (`ustaz_members/{uid}`).
2. **Strict Write Gating Until Logged In**:
   - Unverified anonymous users (not logged into `student_sessions/{uid}` or `ustaz_members/{uid}`) CANNOT write to `/channels/general/messages/*`, `/channels/broadcast/messages/*`, or `/student_threads/*`.
   - Previous messages in `/channels/general/messages/*` and `/channels/broadcast/messages/*` remain readable (bounded `limit <= 100`) so newly joined students immediately see prior messages written before they logged in.
3. **Individual Named Student Accounts**:
   - Each of the 14 Class 5M students (`stu_01`..`stu_14`) has an individual passcode verifier in `studentPassVerifier(accountId)` and canonical name in `studentOfficialName(accountId)` enforced server-side.
   - Students cannot read or write another student's private thread `/student_threads/{otherAccountId}`.
   - Students cannot forge another student's name or masquerade as an Ustaz.
4. **Secret Isolation**: `/student_verifications/{uid}`, `/ustaz_verifications/{uid}`, and `/chat_config/secret` have `allow read: if false;` and plaintext passcodes are never stored in the repo or database.
