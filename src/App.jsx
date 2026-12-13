import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";

const API_URL = "http://localhost:3001/blogs";
const MAX_WORDS = 1000;

function countWords(text) {
  const trimmed = String(text || "").trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function getYouTubeEmbedUrl(url) {
  if (!url) return null;
  const trimmed = url.trim();
  const watchMatch = trimmed.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
  if (watchMatch) return `https://www.youtube.com/embed/${watchMatch[1]}`;
  const shortMatch = trimmed.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/);
  if (shortMatch) return `https://www.youtube.com/embed/${shortMatch[1]}`;
  return null;
}

function MediaRenderer({ imageUrl, videoUrl, title, compact = false }) {
  const ytEmbed = getYouTubeEmbedUrl(videoUrl);

  return (
    <>
      {imageUrl?.trim() && (
        <img
          src={imageUrl.trim()}
          alt={title || "Blog visual"}
          className="blog-media-preview"
          style={compact ? { maxHeight: "190px" } : undefined}
        />
      )}

      {videoUrl?.trim() && ytEmbed && (
        <div style={{ marginBottom: "12px" }}>
          <iframe
            src={ytEmbed}
            title={title || "Embedded video"}
            className="blog-video-preview"
            style={{ height: compact ? "200px" : "300px", border: 0 }}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      )}

      {videoUrl?.trim() && !ytEmbed && (
        <video
          src={videoUrl.trim()}
          controls
          className="blog-video-preview"
          style={compact ? { maxHeight: "200px" } : undefined}
        />
      )}
    </>
  );
}

const EMPTY_FORM = {
  title: "",
  author: "",
  content: "",
  imageUrl: "",
  videoUrl: "",
};

export default function App() {
  const [blogs, setBlogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedBlog, setSelectedBlog] = useState(null);

  const fetchBlogs = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await axios.get(API_URL);
      setBlogs(Array.isArray(res.data) ? res.data : []);
    } catch {
      setErrorMsg(
        "Failed to load blogs from JSON Server (http://localhost:3001/blogs). Please make sure JSON Server is running."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBlogs();
  }, [fetchBlogs]);

  const wordCount = useMemo(() => countWords(form.content), [form.content]);
  const isOverLimit = wordCount > MAX_WORDS;

  const filteredBlogs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return blogs;
    return blogs.filter((b) => {
      const inTitle = String(b.title || "").toLowerCase().includes(q);
      const inAuthor = String(b.author || "").toLowerCase().includes(q);
      const inContent = String(b.content || "").toLowerCase().includes(q);
      return inTitle || inAuthor || inContent;
    });
  }, [blogs, searchTerm]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError("");
  };

  const handleStartEdit = (blog) => {
    setEditingId(blog.id);
    setForm({
      title: blog.title || "",
      author: blog.author || "",
      content: blog.content || "",
      imageUrl: blog.imageUrl || "",
      videoUrl: blog.videoUrl || "",
    });
    setFormError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    const title = form.title.trim();
    const author = form.author.trim() || "Anonymous";
    const content = form.content.trim();
    const imageUrl = form.imageUrl.trim();
    const videoUrl = form.videoUrl.trim();

    if (!title) {
      setFormError("Blog title is required.");
      return;
    }
    if (!content) {
      setFormError("Blog content cannot be empty.");
      return;
    }
    if (countWords(content) > MAX_WORDS) {
      setFormError(`Blog content exceeds the maximum limit of ${MAX_WORDS} words.`);
      return;
    }

    setSubmitting(true);
    try {
      if (editingId !== null) {
        const existing = blogs.find((b) => b.id === editingId);
        const updatedPayload = {
          ...(existing || {}),
          title,
          author,
          content,
          imageUrl,
          videoUrl,
          updatedAt: new Date().toISOString().split("T")[0],
        };
        const res = await axios.put(`${API_URL}/${editingId}`, updatedPayload);
        setBlogs((prev) => prev.map((b) => (b.id === editingId ? res.data : b)));
        if (selectedBlog?.id === editingId) {
          setSelectedBlog(res.data);
        }
        handleCancelEdit();
      } else {
        const newPayload = {
          title,
          author,
          content,
          imageUrl,
          videoUrl,
          createdAt: new Date().toISOString().split("T")[0],
        };
        const res = await axios.post(API_URL, newPayload);
        setBlogs((prev) => [res.data, ...prev]);
        setForm(EMPTY_FORM);
      }
    } catch {
      setFormError("API request failed while saving the blog post. Check JSON Server.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API_URL}/${id}`);
      setBlogs((prev) => prev.filter((b) => b.id !== id));
      if (selectedBlog?.id === id) {
        setSelectedBlog(null);
      }
      if (editingId === id) {
        handleCancelEdit();
      }
    } catch {
      setErrorMsg("Failed to delete blog post. Please try again.");
    }
  };

  return (
    <div className="container">
      <header className="header">
        <div>
          <h1>Blog Application (CRUD)</h1>
          <p>Create, read, update, delete & search posts with React, Axios & JSON Server</p>
        </div>

        <input
          type="text"
          className="search-box"
          placeholder="Search blogs by keyword, title, or author..."
          aria-label="Search blogs"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </header>

      <div className="layout-grid">
        {/* Add / Edit Blog Form */}
        <section className="card" aria-label="Blog Form">
          <h2 className="card-title">{editingId !== null ? "Edit Blog Post" : "Add New Blog"}</h2>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="blog-title">Title *</label>
              <input
                id="blog-title"
                name="title"
                type="text"
                placeholder="Enter blog title"
                value={form.title}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="blog-author">Author</label>
              <input
                id="blog-author"
                name="author"
                type="text"
                placeholder="Your name"
                value={form.author}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="blog-image">Image URL (optional)</label>
              <input
                id="blog-image"
                name="imageUrl"
                type="url"
                placeholder="https://example.com/image.jpg"
                value={form.imageUrl}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="blog-video">Video URL — MP4 or YouTube (optional)</label>
              <input
                id="blog-video"
                name="videoUrl"
                type="url"
                placeholder="https://example.com/video.mp4 or YouTube link"
                value={form.videoUrl}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="blog-content">Content * (Max {MAX_WORDS} words)</label>
              <textarea
                id="blog-content"
                name="content"
                placeholder="Write your blog content here..."
                value={form.content}
                onChange={handleChange}
              />
              <div className={`word-counter ${isOverLimit ? "limit-exceeded" : ""}`}>
                <span>
                  Words: {wordCount} / {MAX_WORDS}
                </span>
                {isOverLimit && <span>Limit exceeded!</span>}
              </div>
            </div>

            {formError && (
              <p className="status-error" style={{ marginBottom: "12px", padding: "10px" }}>
                {formError}
              </p>
            )}

            <div className="btn-row">
              <button type="submit" className="btn btn-primary" disabled={submitting || isOverLimit}>
                {submitting
                  ? "Saving..."
                  : editingId !== null
                    ? "Update Blog"
                    : "Publish Blog"}
              </button>

              {editingId !== null && (
                <button type="button" className="btn btn-outline" onClick={handleCancelEdit}>
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Blogs List & Status Handling */}
        <section className="card" aria-label="Blogs List">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "14px",
              gap: "8px",
            }}
          >
            <h2 className="card-title" style={{ marginBottom: 0 }}>
              Posts ({filteredBlogs.length})
            </h2>
            <button type="button" className="btn btn-outline btn-sm" onClick={fetchBlogs}>
              Refresh
            </button>
          </div>

          {loading && (
            <div className="status-box status-loading">Loading blogs from server...</div>
          )}

          {!loading && errorMsg && (
            <div className="status-box status-error">{errorMsg}</div>
          )}

          {!loading && !errorMsg && filteredBlogs.length === 0 && (
            <div className="status-box status-empty">
              {searchTerm.trim()
                ? `No blogs match "${searchTerm.trim()}". Try another keyword.`
                : "No blogs available yet. Create your first blog post using the form!"}
            </div>
          )}

          {!loading && !errorMsg && filteredBlogs.length > 0 && (
            <div className="blogs-list">
              {filteredBlogs.map((blog) => (
                <article key={blog.id} className="blog-item">
                  <div className="blog-meta">
                    By <strong>{blog.author || "Anonymous"}</strong> • {blog.createdAt || "Recent"} •{" "}
                    {countWords(blog.content)} words
                  </div>
                  <h3 className="blog-title">{blog.title}</h3>

                  <MediaRenderer
                    imageUrl={blog.imageUrl}
                    videoUrl={blog.videoUrl}
                    title={blog.title}
                    compact
                  />

                  <p className="blog-excerpt">
                    {blog.content.length > 220
                      ? `${blog.content.slice(0, 220)}...`
                      : blog.content}
                  </p>

                  <div className="btn-row">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setSelectedBlog(blog)}
                    >
                      View Blog
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => handleStartEdit(blog)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => handleDelete(blog.id)}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* View Full Blog Modal */}
      {selectedBlog && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={selectedBlog.title}
          onClick={() => setSelectedBlog(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <div className="blog-meta">
                  By <strong>{selectedBlog.author || "Anonymous"}</strong> •{" "}
                  {selectedBlog.createdAt || "Recent"} • {countWords(selectedBlog.content)} words
                </div>
                <h2 className="blog-title" style={{ fontSize: "1.35rem", marginBottom: 0 }}>
                  {selectedBlog.title}
                </h2>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setSelectedBlog(null)}
              >
                Close
              </button>
            </div>

            <MediaRenderer
              imageUrl={selectedBlog.imageUrl}
              videoUrl={selectedBlog.videoUrl}
              title={selectedBlog.title}
            />

            <div className="modal-content">{selectedBlog.content}</div>
          </div>
        </div>
      )}
    </div>
  );
}