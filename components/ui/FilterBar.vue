<template>
  <div class="filter-bar">
    <div class="filter-pills-wrap">
      <div class="filter-pills" role="tablist" :aria-label="ariaLabel">
        <button
          v-for="cat in categories"
          :key="cat.id"
          type="button"
          role="tab"
          class="filter-pill"
          :class="{ 'filter-pill--active': modelValue === cat.id }"
          :aria-selected="modelValue === cat.id"
          @click="$emit('update:modelValue', cat.id)"
        >
          <span>{{ cat.label }}</span>
          <span v-if="typeof cat.count === 'number'" class="filter-pill__count">{{ cat.count }}</span>
        </button>
      </div>
    </div>

    <div v-if="sortOptions?.length || showSearch" class="filter-controls">
      <div
        v-if="sortOptions?.length"
        class="sort-toggle"
        role="group"
        :aria-label="sortAriaLabel"
      >
        <button
          v-for="opt in sortOptions"
          :key="opt.id"
          type="button"
          class="sort-btn"
          :class="{ 'sort-btn--active': sortValue === opt.id }"
          :aria-pressed="sortValue === opt.id"
          @click="$emit('update:sortValue', opt.id)"
        >
          {{ opt.label }}
        </button>
      </div>

      <div v-if="showSearch" class="filter-search">
        <AppIcon name="search" class="filter-search__icon" />
        <input
          :value="searchQuery"
          type="search"
          class="filter-search__input"
          :placeholder="searchPlaceholder"
          :aria-label="searchPlaceholder"
          @input="$emit('update:searchQuery', ($event.target as HTMLInputElement).value)"
        />
        <button
          v-if="searchQuery"
          type="button"
          class="filter-search__clear"
          :aria-label="clearLabel"
          @click="$emit('update:searchQuery', '')"
        >
          <AppIcon name="times" />
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
export interface FilterCategoryOption {
  id: string
  label: string
  count?: number
}

export interface FilterSortOption {
  id: string
  label: string
}

withDefaults(
  defineProps<{
    modelValue: string
    categories: FilterCategoryOption[]
    sortOptions?: FilterSortOption[]
    sortValue?: string
    sortAriaLabel?: string
    showSearch?: boolean
    searchQuery?: string
    searchPlaceholder?: string
    clearLabel?: string
    ariaLabel?: string
  }>(),
  {
    sortOptions: () => [],
    sortValue: '',
    sortAriaLabel: 'Sort order',
    showSearch: false,
    searchQuery: '',
    searchPlaceholder: 'Search…',
    clearLabel: 'Clear search',
    ariaLabel: 'Category filter',
  },
)

defineEmits<{
  'update:modelValue': [value: string]
  'update:sortValue': [value: string]
  'update:searchQuery': [value: string]
}>()
</script>

<style scoped lang="scss">
.filter-bar {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.9rem;
  width: 100%;
  max-width: 1100px;
  margin: 0 auto 2.5rem;
  box-sizing: border-box;
}

.filter-pills-wrap {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  overflow: hidden;
  position: relative;
}

.filter-pills {
  display: flex;
  align-items: center;
  justify-content: safe center;
  gap: 0.55rem;
  width: max-content;
  max-width: 100%;
  margin-inline: auto;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
  padding-block: 0.25rem;

  &::-webkit-scrollbar {
    display: none;
  }
}

.filter-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.5rem 1rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.11);
  color: var(--text-secondary);
  font-family: inherit;
  font-size: 0.84rem;
  font-weight: 500;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  transition: all 0.25s cubic-bezier(0.22, 1, 0.36, 1);

  &:hover {
    background: rgba(255, 255, 255, 0.08);
    border-color: rgba(201, 168, 124, 0.35);
    color: var(--text-primary);
  }

  &.filter-pill--active {
    background: var(--accent);
    border-color: var(--accent);
    color: #0a0e1a;
    font-weight: 600;
    box-shadow: 0 6px 20px rgba(201, 168, 124, 0.22);

    .filter-pill__count {
      background: rgba(10, 14, 26, 0.16);
      color: #0a0e1a;
    }
  }
}

.filter-pill__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.3rem;
  height: 1.3rem;
  padding: 0 0.32rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  font-size: 0.72rem;
  font-weight: 600;
}

.filter-controls {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  width: 100%;
  max-width: 100%;
  min-width: 0;
}

.sort-toggle {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: center;
  max-width: 100%;
  padding: 0.22rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.1);
  gap: 0.15rem;
  box-sizing: border-box;
}

.sort-btn {
  padding: 0.42rem 0.9rem;
  border-radius: 999px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  font-family: inherit;
  font-size: 0.8rem;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.22s ease;

  @media (max-width: 480px) {
    padding: 0.36rem 0.65rem;
    font-size: 0.74rem;
  }

  &:hover:not(.sort-btn--active) {
    color: var(--text-primary);
  }

  &.sort-btn--active {
    background: rgba(201, 168, 124, 0.18);
    color: var(--accent);
    font-weight: 600;
  }
}

.filter-search {
  position: relative;
  display: flex;
  align-items: center;
  min-width: 220px;
}

.filter-search__icon {
  position: absolute;
  inset-inline-start: 0.95rem;
  font-size: 0.85rem;
  color: var(--accent);
  pointer-events: none;
}

.filter-search__input {
  width: 100%;
  padding: 0.55rem 2.2rem 0.55rem 2.35rem;
  padding-inline-start: 2.35rem;
  padding-inline-end: 2.2rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: var(--text-primary);
  font-family: inherit;
  font-size: 0.86rem;
  outline: none;
  transition: border-color 0.25s ease, background 0.25s ease;

  &::placeholder {
    color: var(--text-secondary);
    opacity: 0.75;
  }

  &:focus {
    border-color: var(--accent);
    background: rgba(255, 255, 255, 0.08);
  }

  &::-webkit-search-cancel-button {
    -webkit-appearance: none;
    appearance: none;
  }
}

.filter-search__clear {
  position: absolute;
  inset-inline-end: 0.6rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.55rem;
  height: 1.55rem;
  border-radius: 50%;
  border: none;
  background: rgba(255, 255, 255, 0.1);
  color: var(--text-secondary);
  font-size: 0.72rem;
  cursor: pointer;

  &:hover {
    background: rgba(255, 255, 255, 0.2);
    color: var(--text-primary);
  }
}

@media (max-width: 900px) {
  .filter-bar {
    gap: 0.75rem;
  }

  .filter-pills-wrap {
    mask-image: linear-gradient(to right, black 0%, black 92%, transparent 100%);
    -webkit-mask-image: linear-gradient(to right, black 0%, black 92%, transparent 100%);
  }

  [dir="rtl"] .filter-pills-wrap {
    mask-image: linear-gradient(to left, black 0%, black 92%, transparent 100%);
    -webkit-mask-image: linear-gradient(to left, black 0%, black 92%, transparent 100%);
  }

  .filter-controls {
    width: 100%;
    justify-content: center;
  }
}
</style>
