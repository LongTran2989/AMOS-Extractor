# Probe: lịch sử ô Remarks (History Viewer APN 1662, bảng `bohi_*`)

Bước 0 của chỉ số tuân thủ eSign. Chỉ chạy trên **AMOS** (DWH không có `bohi_*`). Tất cả đều là `SELECT`.
Các file này **không** nằm trong `npm run validate` mặc định và **không** được `dwh:convert`, vì join `bohi_*` chưa có
trong `schema/`. Kiểm tra cột: `npm run validate -- queries/probes/remark_history/*.sql` (chỉ được còn R2/R5/R8/R10).

Thứ tự chạy:

| File | Tham số | Trả lời câu hỏi |
|---|---|---|
| `p1_sample_infos.sql` | không | 1, 4: tìm 2 Info mẫu (VAE00500 05/12, VAE02205 08/12), `mime_type`/`primkey`, user/giờ/PC/IP, ký tự xuống dòng (`probe_action_hex`) |
| `p2_event_tree.sql` | `event_perfno_i` từ p1 | 1, 2: cây version → changes → info của event, so với giao diện |
| `p2b_event_changes_xml.sql` | như trên | 3: XML `bohi_changes.changes` có chứa toàn bộ Remarks không |
| `p2c_event_wo_remarks.sql` | như trên | 4: `wo_remarks` hiện tại để so với snapshot cuối |
| `p3_remark_placement.sql` | không | 2: Info remark nằm dưới version loại nào, có `changesno_i` NULL không |
| `p4_truncation.sql`, `p4b_length_histogram.sql` | không | 3: có Info dài 255 không, nguồn đầy đủ ở đâu |
| `p5_remark_prefixes.sql`, `p5b_…`, `p5c_…` | không | 5: các tiền tố action liên quan đến remark |
| `p6_old_wo_history.sql` | `event_perfno_i` | chỉ khi p1/p2 không khớp giao diện |

Tham số: thay `<INSERT_EVENT_PERFNO_HERE>` bằng số, **giữ dấu nháy** (`'1234567'`).
p3/p4/p5 dùng cửa sổ `infono_i > MAX - 2000000` (theo khóa chính, nên rẻ); chỉnh số nếu quá chậm hoặc quá ít.

Giờ trên giao diện: Info 1 = 08:13 → `entry_time` = 493 nếu AMOS lưu giờ địa phương (73 nếu UTC).
