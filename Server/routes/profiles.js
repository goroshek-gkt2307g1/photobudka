const express = require('express');
const profileRouter = express.Router();

// 1. ИМПОРТЫ
const {
    addProfile,
    getProfileByID, // (возможно, тут опечатка в регистре, но оставим как у вас)
    getProfileByUserId,
    updateProfile,
    deleteProfile,
    searchProfiles,
    getProfiles,
    getProfileById,
    getActivePhotographers
} = require('../db/profiles');

const authMiddleware = require('../middleware/auth');

// 2. ВАЖНО: КАТАЛОГ ДОЛЖЕН БЫТЬ ВЫШЕ, ЧЕМ '/:id'
profileRouter.get('/catalog', async (req, res) => {
    try {
        const profiles = await getActivePhotographers();
        res.status(200).json(profiles);
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Ошибка загрузки каталога' });
    }
});

// Список профилей (с фильтрами)
profileRouter.get('/', async (req, res) => {
    const { city, genre, maxPrice } = req.query;
    const profiles = await searchProfiles(city, genre, maxPrice);
    res.status(200).json(profiles);
});

// Профиль по ID (ТЕПЕРЬ ОН ПОСЛЕ КАТАЛОГА)
profileRouter.get('/:id', async (req, res) => {
    const profile = await getProfileById(req.params.id);

    if (!profile) {
        return res.status(404).json({
            message: 'Профиль не найден'
        });
    }

    res.status(200).json(profile);
});

// Создание профиля
profileRouter.post('/', authMiddleware, async (req, res) => {
    const existing = await getProfileByUserId(req.userId);

    if (existing) {
        return res.status(400).json({
            message: 'Профиль уже существует'
        });
    }

    const profile = await addProfile(
        req.userId,
        req.body.city,
        req.body.genres,
        req.body.price_hour,
        req.body.description,
        req.body.avatar_url
    );

    res.status(200).json(profile);
});

// Обновление профиля
profileRouter.put('/:id', authMiddleware, async (req, res) => {
    await updateProfile(req.params.id, req.body);
    res.status(200).json({ ok: true });
});

// Удаление профиля
profileRouter.delete('/:id', authMiddleware, async (req, res) => {
    await deleteProfile(req.params.id);
    res.status(200).json({ ok: true });
});

module.exports = profileRouter;