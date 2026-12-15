-- Initial achievement and milestone definitions (original platform content).
-- Conditions are validated by src/domain/progress/achievements.ts.
-- XP and badges reward practice, never an AI band estimate.
-- Re-runnable: existing codes are updated in place.

insert into public.achievements
  (code, category, tier, title_vi, title_en, description_vi, description_en, icon, condition, xp_reward, sort_order)
values
  -- First steps in each skill
  ('first_listening', 'milestone', 'bronze', 'Đôi tai đầu tiên', 'First listen',
   'Hoàn thành phần Listening đầu tiên.', 'Finish your first Listening section.', 'headphones',
   '{"kind":"listening_sections","count":1}', 10, 10),
  ('first_reading', 'milestone', 'bronze', 'Trang đầu tiên', 'First passage',
   'Hoàn thành phần Reading đầu tiên.', 'Finish your first Reading section.', 'book-open',
   '{"kind":"reading_sections","count":1}', 10, 20),
  ('first_writing', 'milestone', 'bronze', 'Bài viết đầu tiên', 'First essay',
   'Nộp bài Writing đầu tiên.', 'Submit your first Writing task.', 'pen-line',
   '{"kind":"writing_tasks","count":1}', 10, 30),
  ('first_mock_test', 'milestone', 'silver', 'Thi thử trọn vẹn', 'Full mock test',
   'Hoàn thành một đề thi thử đầy đủ.', 'Complete a full mock test.', 'trophy',
   '{"kind":"exams_completed","count":1}', 30, 40),
  ('vocab_mastered_100', 'milestone', 'silver', '100 từ vững chắc', '100 words mastered',
   'Có 100 từ ở mức thành thạo trong ôn tập.', 'Have 100 words at mastered level in review.', 'book',
   '{"kind":"vocab_mastered","count":100}', 40, 50),
  ('vocab_mastered_500', 'milestone', 'gold', '500 từ vững chắc', '500 words mastered',
   'Có 500 từ ở mức thành thạo trong ôn tập.', 'Have 500 words at mastered level in review.', 'books',
   '{"kind":"vocab_mastered","count":500}', 100, 60),

  -- Habits and streaks
  ('streak_3', 'streak', 'bronze', 'Khởi động', 'Warming up',
   'Học 3 ngày liên tiếp.', 'Practise 3 days in a row.', 'flame',
   '{"kind":"streak_days","days":3}', 10, 100),
  ('streak_7', 'streak', 'silver', 'Một tuần bền bỉ', 'One steady week',
   'Học 7 ngày liên tiếp.', 'Practise 7 days in a row.', 'flame',
   '{"kind":"streak_days","days":7}', 25, 110),
  ('streak_30', 'streak', 'gold', 'Tháng kỷ luật', 'Disciplined month',
   'Học 30 ngày liên tiếp.', 'Practise 30 days in a row.', 'flame',
   '{"kind":"streak_days","days":30}', 100, 120),
  ('study_time_10h', 'habit', 'silver', '10 giờ chăm chỉ', '10 hours of study',
   'Tổng thời gian học đạt 10 giờ.', 'Reach 10 hours of total study time.', 'clock',
   '{"kind":"study_minutes","minutes":600}', 40, 130),
  ('quests_10', 'habit', 'bronze', 'Thợ săn nhiệm vụ', 'Quest hunter',
   'Hoàn thành 10 nhiệm vụ hằng ngày.', 'Complete 10 daily quests.', 'scroll',
   '{"kind":"quests_completed","count":10}', 20, 140),

  -- Practice volume and XP
  ('writing_tasks_20', 'practice', 'silver', 'Cây bút bền bỉ', 'Steady writer',
   'Nộp 20 bài Writing.', 'Submit 20 Writing tasks.', 'pen-line',
   '{"kind":"writing_tasks","count":20}', 40, 200),
  ('sections_25', 'practice', 'silver', 'Luyện đề chăm chỉ', 'Section regular',
   'Hoàn thành 25 phần Listening hoặc Reading.', 'Finish 25 Listening or Reading sections.', 'medal',
   '{"kind":"sections_completed","count":25}', 40, 210),
  ('xp_1000', 'xp', 'silver', 'Nghìn điểm kinh nghiệm', 'A thousand XP',
   'Tích lũy 1.000 XP.', 'Earn 1,000 XP.', 'zap',
   '{"kind":"total_xp","xp":1000}', 0, 220),

  -- Vocabulary and skills
  ('reviews_100', 'vocabulary', 'bronze', 'Ôn tập chăm chỉ', 'Diligent reviewer',
   'Thực hiện 100 lượt ôn từ vựng.', 'Do 100 vocabulary reviews.', 'repeat',
   '{"kind":"vocab_reviews","count":100}', 20, 300),
  ('listening_accuracy_80', 'skills', 'silver', 'Đôi tai tinh', 'Sharp ears',
   'Đạt 80% câu nghe đúng sau ít nhất 80 câu.', 'Reach 80% listening accuracy over at least 80 answers.', 'headphones',
   '{"kind":"skill_accuracy","skill":"listening","min_accuracy":0.8,"min_attempts":80}', 30, 310),
  ('reading_accuracy_80', 'skills', 'silver', 'Đọc hiểu vững', 'Solid reader',
   'Đạt 80% câu đọc hiểu đúng sau ít nhất 80 câu.', 'Reach 80% reading accuracy over at least 80 answers.', 'book-open',
   '{"kind":"skill_accuracy","skill":"reading","min_accuracy":0.8,"min_attempts":80}', 30, 320),
  ('ipa_correct_100', 'skills', 'silver', 'Tai nghe âm vị', 'Sound spotter',
   'Trả lời đúng 100 câu luyện phát âm.', 'Answer 100 pronunciation drills correctly.', 'audio-lines',
   '{"kind":"skill_correct","skill":"pronunciation","count":100}', 30, 330),
  ('speaking_50', 'skills', 'bronze', 'Mạnh dạn nói', 'Brave speaker',
   'Ghi âm 50 lượt luyện nói.', 'Record 50 speaking practice attempts.', 'mic',
   '{"kind":"speaking_attempts","count":50}', 20, 340)
on conflict (code) do update set
  category = excluded.category, tier = excluded.tier,
  title_vi = excluded.title_vi, title_en = excluded.title_en,
  description_vi = excluded.description_vi, description_en = excluded.description_en,
  icon = excluded.icon, condition = excluded.condition,
  xp_reward = excluded.xp_reward, sort_order = excluded.sort_order;
