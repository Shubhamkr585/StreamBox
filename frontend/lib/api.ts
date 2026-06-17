const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface Video {
  id: string;
  title: string;
  description: string;
  status: 'UPLOAD_PENDING' | 'UPLOADED' | 'PROCESSING' | 'READY' | 'FAILED';
  duration_seconds: number;
  width: number;
  height: number;
  size_bytes: number;
  hls_master_key?: string;
  hlsUrl?: string;
  owner_id: string;
  owner_name?: string;
  created_at: string;
}

export interface FeedResponse {
  videos: Video[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface ContinueWatchingItem {
  id: string;
  title: string;
  description: string;
  hlsUrl: string;
  owner_name: string;
  position_seconds: number;
  duration_seconds: number;
  progress_percent: string;
  watched_at: string;
}

export const api = {
  getToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('streambox_token');
  },

  setToken(token: string) {
    localStorage.setItem('streambox_token', token);
  },

  clearToken() {
    localStorage.removeItem('streambox_token');
    localStorage.removeItem('streambox_user');
  },

  async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const token = this.getToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...((options.headers as Record<string, string>) || {}),
    };

    const res = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed with status ${res.status}`);
    }
    return data as T;
  },

  // Auth
  async register(name: string, email: string, password: string) {
    const res = await this.request<{ user: User; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    this.setToken(res.token);
    localStorage.setItem('streambox_user', JSON.stringify(res.user));
    return res;
  },

  async login(email: string, password: string) {
    const res = await this.request<{ user: User; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    this.setToken(res.token);
    localStorage.setItem('streambox_user', JSON.stringify(res.user));
    return res;
  },

  async getMe() {
    return this.request<{ user: User }>('/api/auth/me');
  },

  // Feed (Milestone 5)
  async getFeed(limit = 20, cursor?: string | null): Promise<FeedResponse> {
    const params = new URLSearchParams({ limit: limit.toString() });
    if (cursor) params.append('cursor', cursor);
    return this.request<FeedResponse>(`/api/videos?${params.toString()}`);
  },

  async getVideo(id: string) {
    return this.request<{ video: Video }>(`/api/videos/${id}`);
  },

  async getVideoStatus(id: string) {
    return this.request<{
      id: string;
      status: string;
      isReady: boolean;
      hlsUrl?: string;
      duration?: number;
    }>(`/api/videos/${id}/status`);
  },

  // Direct Upload (Milestone 2)
  async getUploadUrl(payload: {
    title: string;
    description?: string;
    fileName: string;
    contentType: string;
    sizeBytes: number;
  }) {
    return this.request<{
      videoId: string;
      uploadUrl: string;
      key: string;
      method: string;
    }>('/api/videos/upload-url', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  /**
   * Upload file directly to S3 / Storage emulator with progress reporting
   */
  uploadDirectToS3(
    uploadUrl: string,
    file: File,
    onProgress?: (percent: number, loaded: number, total: number) => void
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', uploadUrl);
      xhr.setRequestHeader('Content-Type', file.type || 'video/mp4');

      if (xhr.upload && onProgress) {
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            const percent = Math.round((event.loaded / event.total) * 100);
            onProgress(percent, event.loaded, event.total);
          }
        };
      }

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve();
        } else {
          reject(new Error(`Direct storage upload failed with status ${xhr.status}`));
        }
      };

      xhr.onerror = () => reject(new Error('Network error during direct storage upload'));
      xhr.send(file);
    });
  },

  async completeUpload(videoId: string) {
    return this.request<{ success: boolean; status: string }>(`/api/videos/${videoId}/complete`, {
      method: 'POST',
    });
  },

  // Playback & Watch Progress (Milestone 4 & 7)
  async getPlayback(videoId: string) {
    return this.request<{
      videoId: string;
      title: string;
      description: string;
      duration: number;
      hlsUrl: string;
    }>(`/api/playback/${videoId}`);
  },

  async saveProgress(videoId: string, positionSeconds: number, durationSeconds: number) {
    return this.request(`/api/videos/${videoId}/progress`, {
      method: 'PUT',
      body: JSON.stringify({ positionSeconds, durationSeconds }),
    });
  },

  async getProgress(videoId: string) {
    return this.request<{
      positionSeconds: number;
      durationSeconds: number;
      hasProgress: boolean;
    }>(`/api/videos/${videoId}/progress`);
  },

  async getContinueWatching(): Promise<{ continueWatching: ContinueWatchingItem[] }> {
    return this.request<{ continueWatching: ContinueWatchingItem[] }>('/api/videos/continue-watching');
  },
};
