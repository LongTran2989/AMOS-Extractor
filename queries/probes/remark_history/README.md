# Probe: lịch sử ô Remarks (History Viewer APN 1662, bảng `bohi_*`)

Bước 0 của chỉ số tuân thủ eSign. Chỉ chạy trên **AMOS acceptance** (dữ liệu đến 01/10/2026, nên chỉ có Info 20/09 của mẫu; Info 15/12 là dòng thêm tay, không truy vấn được) (DWH không có `bohi_*`). Tất cả đều là `SELECT`.
Các file này **không** nằm trong `npm run validate` mặc định và **không** được `dwh:convert`, vì join `bohi_*` chưa có
trong `schema/`. Kiểm tra cột: `npm run validate -- queries/probes/remark_history/*.sql` (chỉ được còn R2/R5/R8/R10).

Thứ tự chạy:

| File | Tham số | Trả lời câu hỏi |
|---|---|---|
| `p1b_find_event_by_number.sql`, `p1c_find_version_by_description.sql` | không | 1: số 8904592 là `workorderno_display` hay `event_perfno_i`; `primkey` khớp cột nào (p1b đi từ wo_header, p1c từ bohi_version) |
| `p1_sample_infos.sql` | không | 1, 4: Info mẫu của Workorder 8904592 (VAE03243, 20/09/2026 05:27, PC VAE-NO-DOCTEAM4, IP 10.4.101.49), `mime_type`/`primkey`, ký tự xuống dòng (`probe_action_hex`) |
| `p2_event_tree.sql` | `event_perfno_i` từ p1 | 1, 2: cây version → changes → info của event, so với giao diện |
| `p2b_event_changes_xml.sql` | như trên | 3: XML `bohi_changes.changes` có chứa toàn bộ Remarks không |
| `p2c_event_wo_remarks.sql` | như trên | 4: `wo_remarks` hiện tại để so với snapshot cuối |
| `p3_remark_placement.sql` | không | 2: Info remark nằm dưới version loại nào, có `changesno_i` NULL không |
| `p4_truncation.sql`, `p4b_length_histogram.sql` | không | 3: có Info dài 255 không, nguồn đầy đủ ở đâu |
| `p5_remark_prefixes.sql`, `p5b_…`, `p5c_…` | không | 5: các tiền tố action liên quan đến remark |
| `p7_truncated_remarks_count.sql`, `p7b_truncated_remarks_sample.sql` | không | 3: chỉ Info "Remarks were modified to…" bị cắt 255 (p4 lẫn Info của Maintenance Event) |
| `p8_changes_remarks_modified.sql`, `p8b_changes_remarks_by_type.sql` | không | 2, 3: Revision (`bohi_changes`) có action "Remarks were modified…": thuộc object nào, XML có giữ đủ nội dung không |
| `p9a_remark_revisions.sql`, `p9b_remark_infos_same_objects.sql` | không | 2: một lần lưu có ghi cả Info lẫn Revision không (so khớp offline) |
| `p6_old_wo_history.sql` | `event_perfno_i` | chỉ khi p1/p2 không khớp giao diện |

AMOS client chỉ nhận câu lệnh bắt đầu bằng `SELECT` (không `WITH`, xóa comment đầu file trước khi chạy).

Tham số: thay `<INSERT_EVENT_PERFNO_HERE>` bằng số, **giữ dấu nháy** (`'1234567'`).
p3/p4/p5 dùng cửa sổ `infono_i > MAX - 2000000` (theo khóa chính, nên rẻ); chỉnh số nếu quá chậm hoặc quá ít.

Giờ trên giao diện: 05:27 → `entry_time` = 327 nếu AMOS lưu giờ địa phương (207 nếu UTC); `entry_date` = 19987.
