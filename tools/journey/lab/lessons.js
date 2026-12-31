// The lessons, in the order in which they build on each other.
const GROUPS = ['Loops and choices', 'Function calls', 'The heap and objects', 'Break it'];
const LESSONS = {
  loop: [0, 'A loop', 'Five times round, and then out.', 'Watch the path at the bottom of the page: a loop draws a zigzag. The jump back up is a single instruction, and so is the test that ends it.'],
  choice: [0, 'if and else', 'One of two ways, never both.', 'The path skips some lines. The processor compares two numbers, and then either jumps over a block of code or does not.'],
  search: [0, 'Search and stop', 'break leaves the loop early.', 'The loop looks at one box of the array at a time. Follow place, it picks the box.'],
  output: [0, 'Loops that print', 'A loop inside a loop.', 'The inner loop starts again from 0 for every row. The output grows one character at a time.'],
  call: [1, 'Calling a function', 'Every call gets fresh memory.', 'square is called twice. Each time a new frame appears under main, and it vanishes when the function returns.'],
  reference: [1, 'Copy or original', 'Pass by value, pass by reference.', 'grow_copy changes its own copy, and the change is lost. grow_real gets the address of plant, so it reaches the original.'],
  recursion: [1, 'Recursion', 'A function that calls itself.', 'Four frames pile up, each with a number of its own. Then they come off again, one by one, multiplying on the way.'],
  heap: [2, 'new and delete', 'Memory that outlives its function.', 'The pointer sits on the stack, the numbers sit on the heap. After delete the pointer still holds the old address, but the block is no longer yours.'],
  vector: [2, 'How a vector grows', 'It moves house when it is full.', 'Each time the vector runs out of room it takes a larger block, carries everything over and gives the old one back. Watch data change, and count the blocks.'],
  unique: [2, 'unique_ptr', 'One owner at a time.', 'After std::move the first pointer holds null, and the second owns the block. The block itself never moved.'],
  move: [2, 'Copy or move', 'A second block, or only the address.', 'The copy gets a block of its own and fills it box by box. The move just takes over the address, and leaves null behind.'],
  lifetime: [2, 'Birth and death', 'Last in, first out.', 'A constructor runs where the object is made, a destructor runs at the closing brace. They end in the opposite order.'],
  virtual: [2, 'Virtual calls', 'One line, two functions.', 'Each object starts with a hidden pointer to a list of its methods. The call looks the function up there. Notice that rex is an Animal first, and becomes a Dog a moment later.'],
  overflow: [3, 'Past the end', 'One box too far.', 'The array has 4 boxes, numbered 0 to 3. C++ does not check, so writing to box 4 lands in whatever lies next to it. Here that is money.'],
  uninitialised: [3, 'No first value', 'Memory is never empty.', 'total was never set. It gets the bytes that an earlier call left behind, so the sum starts at 1000 instead of 0.'],
  dangling: [3, 'A dangling pointer', 'The address of something that is gone.', 'number dies when make_number returns. The first read still finds 42 by luck. Then another call uses the same place, and the value changes.'],
  after_free: [3, 'Use after delete', 'Two pointers, one block.', 'The freed block is handed out again at once. Now mine and yours point to the same place, so writing through one changes the other.'],
  null: [3, 'The null pointer', 'Nothing lives at address 0.', 'Windows keeps the first addresses empty on purpose. Touching them stops the program at once, which is much better than a wrong answer.'],
  runaway: [3, 'Runaway recursion', 'The stack is not endless.', 'Every call takes 100,000 bytes. The stack has about 1,000,000, so after ten calls there is no room for the next one.'],
};
