export interface PaginationParams { page?: number; limit?: number; }
export interface ApiResponse<T = unknown> { success: boolean; data?: T; error?: string; }
