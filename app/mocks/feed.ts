export type FeedItemType = {
    id: string;
    user: {
        username: string;
        avatar?: string;
    };
    caption: string;
    likes: number;
    comments: number;
};

export const mockFeed: FeedItemType[] = [
    {
        id: "1",
        user: {
            username: "helena",
        },
        caption:
            "Caption Caption Caption Caption Caption Caption Caption",
        likes: 12,
        comments: 3,
    },
    {
        id: "2",
        user: {
            username: "cricktop",
        },
        caption: "Second video caption example",
        likes: 87,
        comments: 14,
    },
    {
        id: "3",
        user: {
            username: "sportsdaily",
        },
        caption: "Match highlights and reactions",
        likes: 231,
        comments: 42,
    },
];