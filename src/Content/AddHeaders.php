<?php

/*
 * This file is part of ianm/htmlhead.
 *
 * Copyright (c) IanM.
 *
 * For the full copyright and license information, please view the LICENSE.md
 * file that was distributed with this source code.
 *
 */

namespace IanM\HtmlHead\Content;

use Flarum\Frontend\Document;
use IanM\HtmlHead\CacheRebuilder;
use IanM\HtmlHead\Header;
use Illuminate\Contracts\Cache\Repository as Cache;
use Psr\Http\Message\ServerRequestInterface;

/**
 * Injects the items applied to one frontend; see AddForumHeaders and AddAdminHeaders.
 */
abstract class AddHeaders
{
    abstract protected function frontend(): string;

    public function __construct(
        private readonly Cache $cache,
        private readonly CacheRebuilder $rebuilder,
    ) {
    }

    public function __invoke(Document $document, ServerRequestInterface $request): void
    {
        $frontend = $this->frontend();

        $head = $this->items(Header::CACHE_KEY_HEAD, $frontend);
        $foot = $this->items(Header::CACHE_KEY_FOOT, $frontend);

        $this->addHints($document, [...$head, ...$foot]);

        $this->inject($document, 'head', $head);
        $this->inject($document, 'foot', $foot);
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function items(string $cacheKey, string $frontend): array
    {
        $items = $this->cache->get($cacheKey);

        if ($items === null) {
            // Cold cache miss — rebuild synchronously, then read back
            $this->rebuilder->rebuild();
            $items = $this->cache->get($cacheKey) ?? [];
        }

        return array_filter($items, fn (array $item) => in_array($frontend, $item['pages'] ?? ['forum'], true));
    }

    /**
     * One set of hints per connection, in the head whichever location the items are in:
     * next to a footer script, a hint comes too late to help. An origin the admin
     * added a hint for themselves is left to them.
     *
     * @param array<int, array<string, mixed>> $items
     */
    private function addHints(Document $document, array $items): void
    {
        $hinted = array_merge(...array_column($items, 'hinted'));
        $connections = array_filter(
            array_unique(array_merge(...array_column($items, 'connections')), SORT_REGULAR),
            fn (array $connection) => !in_array($connection['origin'], $hinted, true)
        );

        foreach ($connections as ['origin' => $origin, 'cors' => $cors]) {
            $document->preHead[] = '<link rel="preconnect" href="'.e($origin).'"'.($cors ? ' crossorigin' : '').'>';
        }

        foreach (array_unique(array_column($connections, 'origin')) as $origin) {
            $document->preHead[] = '<link rel="dns-prefetch" href="'.e($origin).'">';
        }
    }

    /**
     * @param array<int, array<string, mixed>> $items
     */
    private function inject(Document $document, string $location, array $items): void
    {
        foreach ($items as $item) {
            // Replace a tag Flarum (or another extension) already outputs, such as description, rather than duplicate it
            $meta = $item['meta'] ?? null;
            if ($meta !== null && array_key_exists($meta['name'], $document->meta)) {
                $document->meta[$meta['name']] = $meta['content'];
                continue;
            }

            $document->{$location}[] = $item['html'];
        }
    }
}
