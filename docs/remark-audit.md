# Kiểm tra tuân thủ ô Remarks (eSign)

Hai quy tắc: (1) mỗi người chỉ ghi entry của chính mình, VAECO ID trong câu phải trùng user AMOS lưu dòng đó (khác = **ký hộ**);
(2) không sửa/xóa entry của người khác, chỉ thêm vào.

## Nguồn dữ liệu (đã probe trên acceptance, 2026-12-15)

Một lần lưu Remarks được AMOS ghi theo **một trong hai đường** (p9: chỉ ~1,3 % ghi cả hai, script gộp lại):

| Đường | Bảng | Nội dung | Giới hạn |
|---|---|---|---|
| Info | `bohi_info.action` = `Remarks were modified to:<br/>dòng<br/>dòng` | Toàn bộ Remarks **sau** khi lưu | Cắt ở 255 ký tự (~1,2 %) |
| Revision | `bohi_changes.action` = `Remarks were modified`, XML `wo_remarks` | Các dòng **trước** (DELETE/oldValue) và **sau** (INSERT/newValue) | Đầy đủ |

`wo_remarks` chỉ là trạng thái hiện tại; `created_by`/`mutator` của nó **không** phải tác giả từng dòng.
Chi tiết probe: `SESSION_CONTEXT.md` và `queries/probes/remark_history/`.

## Chạy

1. Trên AMOS (acceptance để thử, bản thật khi đã tin kết quả), thay `<INSERT_WP_DESC_HERE>` bằng mẫu mô tả WP có `%`
   (ví dụ `A357-2508%`), xóa comment đầu file, chạy và **xuất CSV** (không dùng Excel: XML và text dài):
   - `extract_remark_history_scope.sql` → `scope.csv` (WP × WO)
   - `extract_remark_history_infos.sql` → `infos.csv`
   - `extract_remark_history_revisions.sql` → `revisions.csv`
   - `extract_remark_history_current.sql` → `current.csv` (tùy chọn, để đối chiếu)
2. Trên máy:
   ```
   npm run remark-audit -- --scope scope.csv --infos infos.csv --revisions revisions.csv --current current.csv --qc-list qc_inspectors.csv out.xlsx
   ```
   `--qc-list`: file CSV/xlsx danh sách QC INSPECTOR, bố cục tùy ý; mọi `VAE` + 5 chữ số trong file đều được tính.
   Không có `--qc-list` thì cột `la_qc_inspector` = `?` và không ai bị đánh dấu mạo danh.

## Cách tính

- Với mỗi WO, các lần lưu được xếp theo ngày, giờ (phút, giờ địa phương), rồi số hiệu. Tác giả của một dòng là người lưu
  lần đầu tiên có dòng đó (dòng giống hệt nhau đếm theo multiset; khoảng trắng được chuẩn hóa, dòng trống bỏ qua).
- Dòng có ở lần trước mà không còn ở lần sau, tác giả khác người lưu: **SUA** nếu có dòng mới giống ≥ 0,6, ngược lại **XOA**.
- Revision mang sẵn trạng thái trước: nếu khác lịch sử đang theo dõi → `can_duyet`, và trạng thái của Revision được dùng.
- Snapshot bị cắt 255: dòng cuối (bị dở) bỏ qua; dòng cũ nằm dưới dòng cuối còn thấy được coi là bị che, **không** tính là xóa.
  Dòng lần đầu thấy ở dưới cùng sau một snapshot cắt có tác giả `?` (không biết), không xét ký hộ.
- ID: `VAE\s?\d{5}` → `VAE#####`; `VAE` + số dài/ngắn khác → `can_duyet` (ví dụ `VAE001755`). Không phân biệt hoa thường.
- QC: `QC [CHECKED] OK | NOT OK | NOK | N/OK | DONE` → `QC_OK` / `QC_NOT_OK` / `QC_DONE`.
- **Mạo danh QC**: chỉ QC INSPECTOR được ghi dòng QC. Người lưu dòng QC không có trong `--qc-list` → `MAO_DANH`
  (cả khi dòng không ghi ID, như "QC DONE").
- **Chờ QC**: `WAIT [FOR] QC`, `WAITING FOR QC`, `CHỜ QC`, `ĐỢI QC` (có hoặc không dấu) = người không phải QC báo QC vào kiểm.
  Mỗi yêu cầu được đối chiếu với dòng QC đầu tiên ghi sau đó trên cùng WO → `DA_QC` (ai, lúc nào) hoặc `CHUA_QC`.
- Có chữ QC mà không phải kết quả QC hay yêu cầu QC → `can_duyet`.
- **Ký hộ**: dòng mới do U thêm có ít nhất một ID hợp lệ và không ID nào là U. Dòng QC không có ID: `ky_ho = KHONG_CO_ID`
  (không phải ký hộ, nhưng được đếm riêng trong `tong_hop`).

## Các sheet

| Sheet | Nội dung |
|---|---|
| `qc_entries` | Mọi dòng QC mới: loại, ID trong câu, user lưu, có phải QC INSPECTOR (`Y`/`N`/`?`), `MAO_DANH`, `OK` / `KY_HO` / `KHONG_CO_ID` |
| `mao_danh_qc` | Các dòng QC do người không có trong danh sách QC INSPECTOR lưu |
| `cho_qc` | Các yêu cầu QC: ai ghi, lúc nào, `DA_QC` (QC bởi ai, lúc nào, dòng QC) hoặc `CHUA_QC` |
| `ky_ho` | Mọi dòng mới (QC, GSGT, khác) có ID khác user lưu |
| `sua_xoa` | Mọi lần sửa/xóa dòng của người khác: tác giả gốc, người sửa/xóa, trước, sau |
| `can_duyet` | Snapshot bị cắt, ID sai định dạng, QC không khớp mẫu, trạng thái không khớp, dòng không rõ tác giả bị sửa/xóa |
| `tong_hop` | Số đếm theo WP và theo user (nền cho KPI) |

Cột `nguon` = `INFO <infono_i>` hoặc `REV <changesno_i>` (kèm `+INFO` nếu cùng lần lưu được ghi cả hai đường).

## Giới hạn đã biết

- `wo_remarks` bẻ dòng ở 70 ký tự; một ID bị cắt đôi qua hai dòng sẽ không được nhận ra.
- Info chỉ có giờ đến phút: hai lần lưu khác người trong cùng một phút được xếp theo số hiệu.
