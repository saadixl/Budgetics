import { categoryIcon } from "../lib/categories";
import { money } from "../lib/format";
import Icon from "./Icons";
import { CategoryTile, Money, Progress } from "./ui";

export default function CategoryCard({ category: c, onOpen, onAdd }) {
  const over = c.left < 0;
  const tone = c.pace.tone;
  return (
    <div className="cat-card card" data-tone={tone}>
      <button className="cat-card-hit" onClick={onOpen} aria-label={`Open ${c.title}`} />
      <div className="cat-card-top">
        <CategoryTile icon={categoryIcon(c.title)} color={c.color} />
        <div className="cat-card-name">
          <div className="cat-card-title">{c.title}</div>
          <div className="cat-card-status" data-tone={tone}>{c.pace.label}</div>
        </div>
        <button className="btn icon sm cat-card-add" onClick={onAdd} aria-label={`Add expense to ${c.title}`} title="Add expense">
          <Icon name="plus" size={16} strokeWidth={2.2} />
        </button>
      </div>
      <div className="cat-card-figure">
        <Money value={Math.abs(c.left)} className={over ? "is-over" : ""} />
        <span className="cat-card-figure-label">{over ? "over" : "left"}</span>
      </div>
      <Progress ratio={c.ratio} tone={tone} />
      <div className="cat-card-foot">
        <span>{money(c.spent)} of {money(c.budget, { decimals: c.budget % 1 !== 0 })}</span>
        <span>{c.left > 0 ? `${money(c.safePerDay)}/day` : `${Math.round(c.ratio * 100)}%`}</span>
      </div>
    </div>
  );
}
