-- GLP-1 Face Track - Supabase 設定腳本
-- 請在 Supabase SQL Editor 中執行此腳本

-- ============================================
-- 1. 建立 measurements 資料表
-- ============================================

CREATE TABLE IF NOT EXISTS measurements (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL,
  metrics JSONB NOT NULL,
  pose JSONB,
  is_baseline BOOLEAN DEFAULT false,
  image_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 建立索引以提升查詢效能
CREATE INDEX IF NOT EXISTS idx_measurements_user_id ON measurements(user_id);
CREATE INDEX IF NOT EXISTS idx_measurements_timestamp ON measurements(timestamp);

-- ============================================
-- 2. 啟用 Row Level Security (RLS)
-- ============================================

ALTER TABLE measurements ENABLE ROW LEVEL SECURITY;

-- 用戶只能查看自己的測量資料
CREATE POLICY "Users can view own measurements" ON measurements
  FOR SELECT USING (auth.uid() = user_id);

-- 用戶只能新增自己的測量資料
CREATE POLICY "Users can insert own measurements" ON measurements
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- 用戶只能更新自己的測量資料
CREATE POLICY "Users can update own measurements" ON measurements
  FOR UPDATE USING (auth.uid() = user_id);

-- 用戶只能刪除自己的測量資料
CREATE POLICY "Users can delete own measurements" ON measurements
  FOR DELETE USING (auth.uid() = user_id);

-- ============================================
-- 3. 建立 Storage Bucket
-- ============================================

-- 建立 measurements bucket（如果不存在）
INSERT INTO storage.buckets (id, name, public)
VALUES ('measurements', 'measurements', true)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS Policies
CREATE POLICY "Users can upload own images" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'measurements' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can view own images" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'measurements' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can delete own images" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'measurements' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

-- ============================================
-- 4. 建立 weight_records 資料表（體重追蹤）
-- ============================================

CREATE TABLE IF NOT EXISTS weight_records (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  weight DECIMAL(5,2) NOT NULL,
  recorded_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_weight_records_user_id ON weight_records(user_id);
CREATE INDEX IF NOT EXISTS idx_weight_records_recorded_at ON weight_records(recorded_at);

ALTER TABLE weight_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own weight records" ON weight_records
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own weight records" ON weight_records
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own weight records" ON weight_records
  FOR DELETE USING (auth.uid() = user_id);

-- ============================================
-- 5. 設定認證 (Authentication)
-- ============================================

-- 啟用 Email 認證（預設已啟用）
-- 如需 Google OAuth，請在 Supabase Dashboard > Authentication > Providers 設定

-- ============================================
-- 完成設定！
-- ============================================
