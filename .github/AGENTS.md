# Luật: CI và lịch sử git (`.github/`)

Đọc khi sửa code trong `.github/`. Luật chung ở `AGENTS.md` gốc; luật của các thư mục cha cũng áp dụng. Số mục theo file gốc.

## Mục 13 · Git, nhánh và bộ mặt repo

### Viết lại lịch sử — chỉ khi thật cần, theo đúng thứ tự

1. `git bundle create <file> --all` để sao lưu toàn bộ ref.
2. Viết lại trên **bản sao**, không làm trên repo đang có việc chưa commit.
3. So `git rev-parse <nhánh>^{tree}` trước và sau: phải **trùng khít** — chỉ thông điệp được đổi, nội dung thì không.
4. Push, rồi đồng bộ repo đang làm việc bằng cách dời ref (giữ nguyên phần chưa commit).
5. Báo mọi người clone lại; ai push từ bản cũ là lịch sử cũ quay về.
