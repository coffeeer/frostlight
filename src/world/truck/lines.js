// On-screen speech for the gnome (shown to users, so it stays in Vietnamese).
export const LINES = {
  arrive: [
    'Xe tới rồi đây!',
    'Bíp bíp, xe tuyết có mặt!',
    'Chào bạn, xúc tuyết thôi!',
    'Sẵn sàng chở tuyết!',
    'Thùng rỗng rồi, đổ vào đi!',
    'Lùi… lùi… đỗ!',
    'Hôm nay tuyết nhiều ghê!',
    'Ho ho ho! Làm việc nào!',
  ],
  back: ['Đổ xong rồi, ta quay lại đây!', 'Chuyến nữa nhé?', 'Bãi tuyết đầy ụ luôn rồi!', 'Về rồi nè, tiếp đi!', 'Nhanh như tuần lộc!', 'Thùng sạch bong rồi!'],
  poke: [
    'Ơ, cù ta à?',
    'Hihi, nhột quá!',
    'Chào bạn nha!',
    'Ta là tài xế giỏi nhất Bắc Cực!',
    'Bạn muốn đi nhờ không?',
    'Ta lái xe 300 năm rồi đấy!',
    'Mũ ta đẹp không?',
    'Đừng bấm còi giùm ta nhé!',
    'Ông già Noel là sếp của ta!',
    'Râu này ta nuôi mấy trăm năm đấy!',
    'Giáng Sinh vui vẻ!',
    'Ta thích cacao nóng lắm!',
    'Xúc tuyết khỏe người lắm đó!',
    'Bạn có thấy tuần lộc của ta không?',
  ],
  annoyed: ['Thôi mà, đừng chọc nữa!', 'Ta đang lái xe đó!', 'Hừm! Bấm hoài vậy!', 'Ta mách ông già Noel đấy!', 'Đủ rồi nha!'],
  busy: ['Đợi chút, đang bận!', 'Lát nữa nhé!', 'Không thấy ta đang làm à?'],
  dump: ['Tuyệt!', 'Thêm nữa đi!', 'Đổ khéo ghê!', 'Ngon lành!', 'Đầy dần rồi đó!', 'Xúc giỏi quá!', 'Phịch! Hehe', 'Tuyết mịn ghê!'],
  full: ['Đầy rồi! Đi đổ đây~', 'Chật cứng! Lên đường!', 'Ôi nặng quá, đi thôi!', 'Thùng đầy ắp rồi!'],
  leave: ['Tạm biệt nhé!', 'Ta về kho đây!', 'Hẹn gặp lại!', 'Gọi ta khi cần nhé!'],
  idle: [
    'La la la… Jingle bells…',
    'Hừm, trời lạnh ghê…',
    'Cây thông lung linh quá!',
    'Bạn ơi, tuyết kìa!',
    'Ta đợi nè…',
    'Có ai thấy găng tay ta không?',
    'Ước gì có bánh quy gừng…',
    'Mấy ngôi sao đẹp thật…',
    'Ngáp… buồn ngủ quá…',
    'Xúc thêm chút nữa đi bạn!',
  ],
  lightBroken: ['Ơ kìa, đèn hỏng rồi!', 'Lại hỏng đèn nữa à?', 'Hừm… tối thui!', 'Ai tắt đèn của ta?!', 'Đèn ơi là đèn…'],
  lightFixing: ['Để ta sửa!', 'Một phát là xong!', 'Xem ta đây!', 'Đập nhẹ thôi…'],
  lightFixed: ['Xong! Sáng rồi nhé ✓', 'Hehe, đập là sáng!', 'Hoàn hảo!', 'Thợ máy số một!', 'Sáng trưng!'],
  honk: ['Nhanh lên nào!', 'Bíp bíp! Chờ lâu quá!', 'Tuyết đâu rồi?!', 'Ta không có cả ngày đâu!', 'Ê, xúc đi chứ!'],
  stomp: ['GRRR! Ta giận rồi đấy!', 'Hết chịu nổi!!', 'Hừ! Hừ! Hừ!', 'Ta đợi mòn râu rồi!', 'Tức quá đi mất!'],
  calm: ['Hừm… thôi được, làm tiếp!', 'Phù… bình tĩnh nào.', 'Thôi, ta tha cho lần này.', 'Được rồi, ta đợi thêm chút.'],
  pleased: ['Đúng rồi, thế chứ!', 'Tốt lắm!', 'Vậy mới phải chứ!', 'A, cuối cùng cũng có tuyết!'],
  snowman: ['Ơ… người tuyết đó mà!', 'Tội người tuyết quá!', 'Xúc luôn người tuyết hả?!', 'Người tuyết ơi, vĩnh biệt…'],
};

/** Picks lines per group without repeating until the whole group has been used. */
export class LineBag {
  constructor(lines = LINES) {
    this.lines = lines;
    this.bags = {};
    this.last = {};
  }

  next(key) {
    const src = this.lines[key];
    if (!src || !src.length) return '';
    let bag = this.bags[key];
    if (!bag || !bag.length) {
      bag = src.slice();
      for (let i = bag.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (bag.length > 1 && bag[bag.length - 1] === this.last[key]) [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
      this.bags[key] = bag;
    }
    const line = bag.pop();
    this.last[key] = line;
    return line;
  }
}
