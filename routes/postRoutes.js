const router = require("express").Router();
const Post = require("../models/Post");
const Comment = require("../models/Comment");
const auth = require("../middleware/auth");


// GET ALL POSTS
router.get("/", async (req, res) => {
    try {
        let posts = await Post.find()
            .populate("author", "username")
            .sort({ createdAt: -1 })
            .limit(100)
            .lean();

        let comments = await Comment.find({
            post: { $in: posts.map(p => p._id) }
        })
            .populate("author", "username")
            .sort({ createdAt: 1 })
            .lean();

        let map = {};

        comments.forEach(c =>
            (map[c.post.toString()] ||= []).push(c)
        );

        res.json({
            success: true,
            posts: posts.map(p => ({
                ...p,
                comments: map[p._id.toString()] || []
            }))
        });

    } catch (e) {
        res.status(500).json({
            message: "Could not load posts."
        });
    }
});


// CREATE NEW POST
router.post("/", auth, async (req, res) => {
    try {
        let content = String(req.body.content || "").trim();

        if (!content) {
            return res.status(400).json({
                message: "Write something before posting."
            });
        }

        let post = await Post.create({
            author: req.session.userId,
            content
        });

        await post.populate("author", "username");

        res.status(201).json({
            success: true,
            post: {
                ...post.toObject(),
                comments: []
            }
        });

    } catch (e) {
        res.status(500).json({
            message: "Could not create post."
        });
    }
});


// LIKE / UNLIKE POST
router.post("/:id/like", auth, async (req, res) => {
    try {
        let p = await Post.findById(req.params.id);

        if (!p) {
            return res.status(404).json({
                message: "Post not found."
            });
        }

        let id = req.session.userId;

        let liked = p.likes.some(
            x => x.toString() === id
        );

        if (liked) {
            p.likes = p.likes.filter(
                x => x.toString() !== id
            );
        } else {
            p.likes.push(id);
        }

        await p.save();

        res.json({
            success: true,
            likes: p.likes.length,
            liked: !liked
        });

    } catch (e) {
        res.status(500).json({
            message: "Could not update like."
        });
    }
});


// ADD COMMENT TO POST
router.post("/:id/comments", auth, async (req, res) => {
    try {
        let content = String(req.body.content || "").trim();

        if (!content) {
            return res.status(400).json({
                message: "Comment cannot be empty."
            });
        }

        if (!await Post.findById(req.params.id)) {
            return res.status(404).json({
                message: "Post not found."
            });
        }

        let c = await Comment.create({
            post: req.params.id,
            author: req.session.userId,
            content
        });

        await c.populate("author", "username");

        res.status(201).json({
            success: true,
            comment: c
        });

    } catch (e) {
        res.status(500).json({
            message: "Could not add comment."
        });
    }
});


// EXPORT ROUTER
module.exports = router;